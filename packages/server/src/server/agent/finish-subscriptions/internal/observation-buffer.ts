import type { WaitForFinishResult } from "@getpaseo/client/internal/daemon-client";

export type FinishObservationResult = WaitForFinishResult & {
  reason?: "was canceled" | "host unreachable" | "host removed";
  /** The idle child's background work changed without a turn ending. */
  workChanged?: true;
  /** The child already reported to its caller at the end of this turn with no further tool work. */
  reportedToCaller?: boolean;
  /** The completed turn was started and run solely from finish/status notifications. */
  notificationOnly?: true;
  /** AIROOM-PATCH(wakeup-each): a turn was observed after the previous terminal and before this one. */
  turnObserved?: boolean;
};

/** How long a child's permission request is held back while a plugin may answer it. */
export const PERMISSION_NOTICE_GRACE_MS = 20_000;

/** Coalesces duplicate checkpoints and retains terminal results while delivery is pending. */
export function createObservationBuffer(
  signal: AbortSignal,
  holdPermissionNotices?: () => boolean,
) {
  const holdUntil = new Map<string, number>();
  const delivered = new Set<string>();
  const permissions = new Map<string, FinishObservationResult>();
  const resolvedBeforeInitial = new Set<string>();
  let initialPending = true;
  // AIROOM-PATCH(wakeup-each): a first-in-first-out queue, not one slot, so a finish that lands
  // while an earlier one awaits acknowledgement is kept. Each entry carries the turn count at
  // its push, which places every observed turn between two terminals. A work change is no turn
  // end: it never takes a turn's stamp, a real terminal replaces a queued one, and it is dropped
  // behind a queued real terminal, whose decision reads the work as it is then.
  const terminals: Array<{ result: FinishObservationResult; turns: number }> = [];
  /** A turn end arrived from the stream; the initial wait can only repeat it. */
  let ended = false;
  let turns = 0;
  let pushedTurns = 0;
  let consumedTurns = 0;
  let onTurn: (() => void) | undefined;
  // AIROOM-PATCH(wakeup-each): the child's latest state the observation saw, for a decision with no
  // terminal to read it from, as at the follow limit of a watch recovered while following.
  let latest: WaitForFinishResult["final"] | undefined;
  let seen!: () => void;
  const known = new Promise<void>((resolve) => {
    seen = resolve;
  });
  function see(snapshot: WaitForFinishResult["final"]): void {
    latest = snapshot;
    seen();
  }
  let failure: unknown;
  let wake: (() => void) | undefined;
  const abort = () => {
    failure = signal.reason;
    wake?.();
  };
  signal.addEventListener("abort", abort, { once: true });
  function push(result: FinishObservationResult): void {
    if (result.status === "timeout") return;
    if (result.status === "permission") {
      for (const request of result.final?.pendingPermissions ?? []) {
        if (delivered.has(request.id)) continue;
        permissions.set(request.id, result);
        if (!holdUntil.has(request.id))
          holdUntil.set(request.id, Date.now() + PERMISSION_NOTICE_GRACE_MS);
      }
    } else {
      // AIROOM-PATCH(wakeup-each)
      const last = terminals.at(-1);
      if (last?.result.workChanged) terminals.pop();
      if (result.workChanged) {
        if (!terminals.length)
          terminals.push({ result: { ...result, turnObserved: false }, turns: pushedTurns });
      } else {
        terminals.push({ result: { ...result, turnObserved: turns > pushedTurns }, turns });
        pushedTurns = turns;
        ended = true;
      }
    }
    wake?.();
  }
  return {
    pushInitial(result: FinishObservationResult) {
      initialPending = false;
      if (latest === undefined) see(result.final); // AIROOM-PATCH(wakeup-each)
      if (result.status === "permission" && result.final) {
        const pendingPermissions = result.final.pendingPermissions.filter(
          (request) => !resolvedBeforeInitial.has(request.id),
        );
        if (pendingPermissions.length)
          push({ ...result, final: { ...result.final, pendingPermissions } });
      } else if (
        !ended &&
        result.final?.status !== "running" &&
        result.final?.status !== "initializing"
      )
        push(result);
      resolvedBeforeInitial.clear();
    },
    push,
    /** AIROOM-PATCH(wakeup-each): a new turn was observed. */
    turn() {
      turns++;
      onTurn?.();
    },
    /** AIROOM-PATCH(wakeup-each): a turn was observed after the last terminal `next()` returned. */
    turnPending: () => turns > consumedTurns,
    /** AIROOM-PATCH(wakeup-each): calls `listener` on each turn, and now if one is already pending. */
    onTurn(listener: () => void) {
      onTurn = listener;
      if (turns > consumedTurns) listener();
    },
    /** AIROOM-PATCH(wakeup-each): the child's state as published; `state()` reads the latest. */
    see,
    async state(): Promise<WaitForFinishResult["final"]> {
      if (!signal.aborted)
        await Promise.race([
          known,
          new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true })),
        ]);
      return latest ?? null;
    },
    resolved(id: string) {
      if (initialPending) resolvedBeforeInitial.add(id);
      delivered.delete(id);
      permissions.delete(id);
      holdUntil.delete(id);
      wake?.();
    },
    fail(error: unknown) {
      failure = error;
      seen(); // AIROOM-PATCH(wakeup-each)
      wake?.();
    },
    async next(): Promise<FinishObservationResult> {
      while (true) {
        signal.throwIfAborted();
        const first = permissions.entries().next().value;
        if (first && holdPermissionNotices?.()) {
          const remaining = (holdUntil.get(first[0]) ?? 0) - Date.now();
          if (remaining > 0) {
            let timer: ReturnType<typeof setTimeout> | undefined;
            await new Promise<void>((resolve) => {
              wake = resolve;
              timer = setTimeout(resolve, remaining);
            });
            clearTimeout(timer);
            wake = undefined;
            continue;
          }
        }
        if (first) {
          for (const request of first[1].final?.pendingPermissions ?? []) {
            delivered.add(request.id);
            permissions.delete(request.id);
            holdUntil.delete(request.id);
          }
          return first[1];
        }
        // AIROOM-PATCH(wakeup-each)
        const terminal = terminals.shift();
        if (terminal) {
          consumedTurns = terminal.turns;
          return terminal.result;
        }
        if (failure) throw failure;
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
        wake = undefined;
      }
    },
    dispose() {
      signal.removeEventListener("abort", abort);
    },
  };
}
