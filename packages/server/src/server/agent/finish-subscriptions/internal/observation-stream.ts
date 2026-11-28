import type { AgentSnapshotPayload } from "@getpaseo/protocol/messages";
import type { AgentStreamEvent } from "../../agent-sdk-types.js";
import type { HostObservation } from "../../host-operations/index.js";
import type { FinishSubscription, FinishObservationSession } from "../index.js";
import { createObservationBuffer } from "./observation-buffer.js";

interface ObservationScope {
  use<T>(
    serverId: string | undefined,
    action: (host: HostObservation) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T>;
}
function isTerminal(snapshot: AgentSnapshotPayload, event?: AgentStreamEvent): boolean {
  if (snapshot.status === "closed" || snapshot.status === "error") return true;
  return (
    snapshot.status === "idle" &&
    (event?.type === "turn_completed" || event?.type === "turn_canceled")
  );
}
// AIROOM-PATCH(wakeup-each): a turn the child runs opens the gate, whatever started it: a running
// snapshot, or a `turn_started` that carries a `turnId`. A local observe opens with a synthetic
// `turn_started` that carries no `turnId` and the current snapshot, so it opens the gate only
// when the child is really running. A remote host re-fetches the snapshot, which can read idle
// after a fast turn, so the real event's `turnId` opens it on its own. An `initializing`
// snapshot is a session being loaded, as for a history read, and is no turn: a turn that
// follows the load publishes a running snapshot of its own.
function opensTurn(snapshot: AgentSnapshotPayload, event?: AgentStreamEvent): boolean {
  return snapshot.status === "running" || (event?.type === "turn_started" && !!event.turnId);
}
function observeState(
  buffer: ReturnType<typeof createObservationBuffer>,
  snapshot: AgentSnapshotPayload | null,
  event?: AgentStreamEvent,
  lastMessage: string | null = null,
): void {
  buffer.see(snapshot); // AIROOM-PATCH(wakeup-each)
  if (!snapshot) {
    buffer.push({ status: "idle", final: null, lastMessage: null, error: null });
    return;
  }
  if (opensTurn(snapshot, event)) buffer.turn();
  if (event?.type === "permission_resolved") {
    buffer.resolved(event.requestId);
    return;
  }
  if (event?.type === "turn_started") return;
  if (event?.type === "background_work") {
    // An idle child's work can settle without another turn.
    if (snapshot.status === "idle")
      buffer.push({ status: "idle", final: snapshot, lastMessage, error: null, workChanged: true });
    return;
  }
  if (event?.type === "permission_requested") {
    buffer.push({
      status: "permission",
      final: { ...snapshot, pendingPermissions: [event.request] },
      lastMessage,
      error: null,
    });
  } else if (isTerminal(snapshot, event)) {
    buffer.push({
      status: snapshot.status === "error" ? "error" : "idle",
      final: snapshot,
      lastMessage,
      error: snapshot.lastError ?? null,
      ...(event?.type === "turn_canceled" ? { reason: "was canceled" as const } : {}),
    });
  }
}

/** One continuous source feeds a bounded buffer while the caller awaits dispatch. */
export async function openFinishObservation(
  resolver: ObservationScope,
  record: FinishSubscription,
  signal: AbortSignal,
): Promise<FinishObservationSession> {
  signal.throwIfAborted();
  const controller = new AbortController();
  const lifetime = AbortSignal.any([signal, controller.signal]);
  const buffer = createObservationBuffer(lifetime);
  let opened!: () => void;
  let failed!: (error: unknown) => void;
  const ready = new Promise<void>((resolve, reject) => {
    opened = resolve;
    failed = reject;
  });
  // AIROOM-PATCH(wakeup-each): the host's read of the child as it stands, while the route is open.
  let current: ((agentId: string) => Promise<AgentSnapshotPayload | null>) | undefined;
  const route = resolver
    .use(
      record.serverId,
      async (host) => {
        if (host.current) current = (agentId) => host.current!(agentId); // AIROOM-PATCH(wakeup-each)
        const release = await host.observe(
          record.childAgentId,
          (snapshot, event, lastMessage) => observeState(buffer, snapshot, event, lastMessage),
          lifetime,
          (error) => buffer.fail(error),
        );
        opened();
        // The ordinary wait supplies the initial settled snapshot and covers queued admission.
        // Continuous observation buffers checkpoints and terminal events throughout delivery.
        void host
          .wait(record.childAgentId, lifetime)
          .then((result) => {
            buffer.pushInitial(result);
            return undefined;
          })
          .catch((error) => buffer.fail(error));
        try {
          if (!lifetime.aborted)
            await new Promise<void>((resolve) =>
              lifetime.addEventListener("abort", () => resolve(), { once: true }),
            );
        } finally {
          await release();
        }
      },
      lifetime,
    )
    .catch((error) => {
      failed(error);
      buffer.fail(error);
    });
  try {
    await ready;
  } catch (error) {
    controller.abort();
    buffer.dispose();
    await route;
    throw error;
  }
  return {
    next: () => buffer.next(),
    // AIROOM-PATCH(wakeup-each)
    turnPending: () => buffer.turnPending(),
    onTurn: (listener) => buffer.onTurn(listener),
    // The child as it stands: a label patch while it is idle publishes nothing, so the host is
    // read first. A host that cannot answer leaves the latest published state.
    async state() {
      const read = current;
      if (read) {
        const now = await read(record.childAgentId).catch(() => undefined);
        if (now) return now;
      }
      return buffer.state();
    },
    async close() {
      controller.abort();
      buffer.dispose();
      await route;
    },
  };
}
