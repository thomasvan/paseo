import type { AgentSnapshotPayload } from "@getpaseo/protocol/messages";
import { getAgentStreamEventTurnId, type AgentStreamEvent } from "../../agent-sdk-types.js";
import type { HostObservation } from "../../host-operations/index.js";
import type { FinishSubscription, FinishObservationSession } from "../index.js";
import { createObservationBuffer } from "./observation-buffer.js";
import type { ReportTracker } from "./report-tracker.js";

type ObservationReportTracker = Pick<ReportTracker, "onActivity" | "isReported">;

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
// follows the load publishes a running snapshot of its own. Since v0.19 the local observer
// forwards a turn's own `turn_started` with no snapshot, and a fast turn may publish no running
// state at all, so the event's `turnId` opens the gate alone.
function opensTurn(snapshot: AgentSnapshotPayload | null, event?: AgentStreamEvent): boolean {
  return snapshot?.status === "running" || (event?.type === "turn_started" && !!event.turnId);
}
function recordActivity(
  event: AgentStreamEvent | undefined,
  reportTracker?: ObservationReportTracker,
): boolean {
  if (event?.type === "turn_started") {
    reportTracker?.onActivity({ type: "turn_started" });
    return true;
  }
  if (event?.type === "timeline" && event.item.type === "tool_call" && !event.item.agentMessage) {
    reportTracker?.onActivity({
      type: "tool_call",
      callId: event.item.callId,
      name: event.item.name,
      status: event.item.status,
    });
    return true;
  }
  return false;
}
function terminalOutcome(
  snapshot: AgentSnapshotPayload,
  event: AgentStreamEvent | undefined,
  lastMessage: string | null,
  reportTracker?: ObservationReportTracker,
  isTurnNotificationOnly?: (turnId: string) => boolean,
) {
  const cleanCompletion = snapshot.status === "idle" && event?.type === "turn_completed";
  const reportedToCaller =
    reportTracker && cleanCompletion ? reportTracker.isReported() : undefined;
  const turnId = event ? getAgentStreamEventTurnId(event) : undefined;
  const notificationOnly =
    cleanCompletion && turnId !== undefined && isTurnNotificationOnly?.(turnId) === true;
  if (cleanCompletion) reportTracker?.onActivity({ type: "turn_completed" });
  return {
    status: snapshot.status === "error" ? ("error" as const) : ("idle" as const),
    final: snapshot,
    lastMessage,
    error: snapshot.lastError ?? null,
    ...(event?.type === "turn_canceled" ? { reason: "was canceled" as const } : {}),
    ...(reportedToCaller !== undefined ? { reportedToCaller } : {}),
    ...(notificationOnly ? { notificationOnly: true as const } : {}),
  };
}
function observeState(
  buffer: ReturnType<typeof createObservationBuffer>,
  snapshot: AgentSnapshotPayload | null,
  event?: AgentStreamEvent,
  lastMessage: string | null = null,
  reportTracker?: ObservationReportTracker,
  isTurnNotificationOnly?: (turnId: string) => boolean,
): void {
  // AIROOM-PATCH(wakeup-each): before the activity early return, which takes `turn_started`. An
  // activity event the local observer forwards with no snapshot leaves the latest state as it was.
  if (snapshot || !event) buffer.see(snapshot);
  if (opensTurn(snapshot, event)) buffer.turn();
  if (recordActivity(event, reportTracker)) return;
  if (!snapshot) {
    buffer.push({ status: "idle", final: null, lastMessage: null, error: null });
    return;
  }
  if (event?.type === "permission_resolved") {
    buffer.resolved(event.requestId);
    return;
  }
  if (event?.type === "background_work") {
    // An idle child's work can settle without another turn.
    if (snapshot.status === "idle")
      buffer.push({
        status: "idle",
        final: snapshot,
        lastMessage,
        error: null,
        workChanged: true,
        ...(reportTracker ? { reportedToCaller: reportTracker.isReported() } : {}),
      });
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
    buffer.push(
      terminalOutcome(snapshot, event, lastMessage, reportTracker, isTurnNotificationOnly),
    );
  }
}

/** One continuous source feeds a bounded buffer while the caller awaits dispatch. */
export async function openFinishObservation(
  resolver: ObservationScope,
  record: FinishSubscription,
  signal: AbortSignal,
  reportTracker?: ObservationReportTracker,
  isTurnNotificationOnly?: (turnId: string) => boolean,
  holdPermissionNotices?: () => boolean,
): Promise<FinishObservationSession> {
  signal.throwIfAborted();
  const controller = new AbortController();
  const lifetime = AbortSignal.any([signal, controller.signal]);
  const buffer = createObservationBuffer(lifetime, holdPermissionNotices);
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
          (snapshot, event, lastMessage) =>
            observeState(
              buffer,
              snapshot,
              event,
              lastMessage,
              reportTracker,
              isTurnNotificationOnly,
            ),
          lifetime,
          (error) => buffer.fail(error),
        );
        opened();
        // The ordinary wait supplies the initial settled snapshot and covers queued admission.
        // Continuous observation buffers checkpoints and terminal events throughout delivery.
        void host
          .wait(record.childAgentId, lifetime)
          .then((result) => {
            buffer.pushInitial(
              reportTracker && result.status === "idle" && result.final?.status === "idle"
                ? { ...result, reportedToCaller: reportTracker.isReported() }
                : result,
            );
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
