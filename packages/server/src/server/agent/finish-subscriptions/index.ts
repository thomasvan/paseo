import { setTimeout as pause } from "node:timers/promises";
import { HostObservationError } from "../host-operations/index.js";
import { randomUUID } from "node:crypto";
import type { Logger } from "pino";
import type { WaitForFinishResult } from "@getpaseo/client/internal/daemon-client";
import type { FinishObservationResult } from "./internal/observation-buffer.js";
import {
  AgentMessageWithdrawnError,
  type AgentMessageDelivery,
  type RecipientClosureReason,
} from "../agent-messages/index.js";
import { getParentAddressFromLabels } from "@getpaseo/protocol/agent-labels";
import { getCreatorAddressFromLabels } from "../creator-mark.js"; // AIROOM-PATCH(wakeup-each)
import {
  formatFinishNotificationBody,
  finishNotificationEvents,
  type FinishNotificationReason,
} from "./internal/notification.js";
import {
  createFollowing,
  FOLLOW_LIMIT,
  type Decision,
  type FollowOutcome,
  type Notice,
} from "./internal/following.js";
import { createReportTracker, type ReportTracker } from "./internal/report-tracker.js";
export { createJsonFinishSubscriptionStore } from "./internal/json-store.js";

export interface FinishSubscription {
  id: string;
  callerAgentId: string;
  childAgentId: string;
  serverId?: string;
  /** Creation subscriptions stop reporting after the child is detached. */
  requireParentOwnership?: boolean;
  /**
   * Set once the child ended a turn with work pending that will start its next turn. The
   * subscription then follows the child silently until it settles or the follow limit passes.
   */
  followingSince?: string;
  /** The agent message whose completion this reports. Withdrawing it ends the subscription. */
  messageId?: string;
  /** Set when the recipient was archived or deleted before the queued prompt was delivered. */
  undeliveredReason?: RecipientClosureReason;
  /**
   * AIROOM-PATCH(wakeup-each): the watch re-armed after it settled and waits for the child's next
   * turn. Absent means the gate is open, as for a fresh registration or a record upstream wrote.
   */
  awaitingTurn?: true;
}
/**
 * Work that will start the child's next turn without a new prompt from the caller.
 * Recurring triggers such as heartbeats are not pending work: they never settle.
 */
export type PendingWork = "turn" | "background work" | "queued messages" | "delegated agents";
export interface FinishSubscriptionStore {
  list(): Promise<FinishSubscription[]>;
  put(subscription: FinishSubscription): Promise<void>;
  remove(id: string): Promise<void>;
}
export interface FinishObservationSession {
  next(): Promise<FinishObservationResult>;
  close(): Promise<void>;
  /** AIROOM-PATCH(wakeup-each): a turn was observed after the last terminal `next()` returned. */
  turnPending?(): boolean;
  /** AIROOM-PATCH(wakeup-each): calls `listener` on each observed turn, and now if one is pending. */
  onTurn?(listener: () => void): void;
  /**
   * AIROOM-PATCH(wakeup-each): the child as it stands: its host's current read, else the latest
   * state the observation saw, once it saw one. Read for every re-arm decision, because a
   * terminal carries the labels of its own moment and a label patch while idle publishes none.
   */
  state?(): Promise<WaitForFinishResult["final"]>;
}
/** What finish subscriptions need from message delivery. */
export type FinishMessages = Pick<
  AgentMessageDelivery,
  "dispatchOf" | "enqueue" | "hasPending" | "onEnqueued" | "waitForDispatch"
>;
export type FinishObservationReportTracker = Pick<ReportTracker, "onActivity" | "isReported">;
export interface FinishObservation {
  open(
    subscription: FinishSubscription,
    signal: AbortSignal,
    reportTracker?: FinishObservationReportTracker,
  ): Promise<FinishObservationSession>;
  /** The child's own pending work. Empty when its host cannot tell, as for remote children. */
  pendingWork(subscription: FinishSubscription): readonly PendingWork[];
  /** Whether the child currently has an in-flight turn (including starting turns). */
  isTurnRunning?(subscription: FinishSubscription): boolean;
}
interface Dependencies extends FinishObservation {
  store: FinishSubscriptionStore;
  messages(): FinishMessages;
  callerIsActive(agentId: string): Promise<boolean>;
  /**
   * AIROOM-PATCH(wakeup-each): archive state from agent storage, because the live closed payload
   * carries `archivedAt: null`. Read for a local child only.
   */
  childArchived?(agentId: string): Promise<boolean>;
  serverId: string;
  logger: Logger;
  retryDelayMs?: number;
  /** How long a child with pending work is followed before its last reply is reported. */
  followLimitMs?: number;
}
export interface FinishRegistration {
  /** The prompt was accepted. Replaces preceding registrations for this pair. */
  accept(): void;
  /** Rejected dispatch preserves preceding registrations. */
  reject(): Promise<void>;
  /** Follow a queued prompt's dispatch promise through acceptance or non-withdrawal failure. */
  followDispatch(dispatched: Promise<unknown>): void;
}
export interface FinishSubscriptions {
  start(): Promise<void>;
  /** Pending notification intent, including registration, recovery and unacknowledged delivery. */
  hasPendingForCaller(agentId: string): boolean;
  /** How many distinct agents, on any host, the caller holds an open subscription on. */
  awaitedCount(agentId: string): number;
  /** Called with the caller whenever its `awaitedCount` changed. Returns the way to stop. */
  onAwaitedChange(listener: (callerAgentId: string) => void): () => void;
  register(
    input: Omit<FinishSubscription, "id">,
    pendingDispatch?: boolean,
  ): Promise<FinishRegistration>;
  /** The message was withdrawn before delivery, so there is no completion to report. */
  withdraw(messageId: string): Promise<void>;
  /** The recipient was archived or deleted before the queued prompt was delivered. */
  recipientClosed(messageId: string, reason: RecipientClosureReason): Promise<void>;
  close(): Promise<void>;
}
interface Watch {
  records: FinishSubscription[];
  controller: AbortController;
  decision: Promise<boolean>;
  decide(accepted: boolean): void;
  pending: boolean;
  /**
   * AIROOM-PATCH(wakeup-each): waiting for a turn and holding no outcome. Such a watch brings its
   * caller nothing until the child runs again, so it counts as no delegation, no awaited agent,
   * and pins nothing. Changed through `markAwaiting`.
   */
  awaiting: boolean;
  /** AIROOM-PATCH(wakeup-each): one last attempt at a gate-open write still owed, before close. */
  flushGate?(): Promise<void>;
  finishing?: boolean;
  recheckOnStop?: Set<Watch>;
  reportTracker: ReportTracker;
  task?: Promise<void>;
  /** Decides a followed child's state again; see `createFollowing`. */
  recheck?(): void;
}
/** AIROOM-PATCH(wakeup-each): one read of the observation, and its value once it settled. */
interface HeldRead {
  promise: Promise<FinishObservationResult>;
  value?: FinishObservationResult;
}
function key(
  record: Pick<FinishSubscription, "callerAgentId" | "childAgentId" | "serverId">,
): string {
  return JSON.stringify([record.callerAgentId, record.childAgentId, record.serverId]);
}
/** AIROOM-PATCH(wakeup-each): the record as stored with the gate waiting or open. */
function gated(record: FinishSubscription, awaitingTurn: boolean): FinishSubscription {
  const { awaitingTurn: _previous, ...rest } = record;
  return awaitingTurn ? { ...rest, awaitingTurn: true } : rest;
}
function isUndelivered(watch: Watch): boolean {
  return watch.records.some((record) => record.undeliveredReason !== undefined);
}
const DEFAULT_FOLLOW_LIMIT_MS = 24 * 60 * 60_000;

/** Owns durable intent, live observation, supersession, and dispatch acknowledgment. */
export function createFinishSubscriptions(deps: Dependencies): FinishSubscriptions {
  const tasks = new Set<Promise<void>>();
  const watches = new Map<string, Set<Watch>>();
  let closed = false;
  let recovering = true;
  const recoveredClosures = new Map<string, RecipientClosureReason>();
  let unsubscribeEnqueued: (() => void) | undefined;
  const registering = new Map<string, number>();
  const awaitedListeners = new Set<(callerAgentId: string) => void>();
  let mutations = Promise.resolve();
  function normalizeServerId(serverId: string | undefined): string | undefined {
    return serverId === deps.serverId ? undefined : serverId;
  }
  function awaitedCount(agentId: string): number {
    const awaited = new Set<string>();
    for (const group of watches.values())
      for (const watch of group) {
        const { callerAgentId, childAgentId, serverId } = watch.records[0]!;
        // AIROOM-PATCH(wakeup-each): a watch waiting for a turn awaits nothing yet.
        if (callerAgentId === agentId && !watch.awaiting)
          awaited.add(JSON.stringify([childAgentId, serverId]));
      }
    return awaited.size;
  }
  /** Runs a change to the watches and tells listeners if it changed what the caller awaits. */
  function changingAwaited(callerAgentId: string, change: () => void): void {
    const before = awaitedCount(callerAgentId);
    change();
    if (awaitedCount(callerAgentId) === before) return;
    for (const listener of awaitedListeners) {
      try {
        listener(callerAgentId);
      } catch (error) {
        deps.logger.error({ err: error }, "Awaited agents listener failed");
      }
    }
  }
  /** AIROOM-PATCH(wakeup-each): a watch that starts or stops waiting changes what its caller awaits. */
  function markAwaiting(watch: Watch, awaiting: boolean): void {
    if (watch.awaiting === awaiting) return;
    changingAwaited(watch.records[0]!.callerAgentId, () => {
      watch.awaiting = awaiting;
    });
  }
  function ensureMessageSubscription(): void {
    if (unsubscribeEnqueued || closed) return;
    unsubscribeEnqueued = deps.messages().onEnqueued(({ recipientId, source }) => {
      if (source?.kind !== "agent-message") return;
      const group = watches.get(
        key({
          callerAgentId: recipientId,
          childAgentId: source.agentId,
          serverId: normalizeServerId(source.serverId),
        }),
      );
      if (!group) return;
      for (const watch of group) {
        if (!watch.pending) watch.reportTracker.markReported();
      }
    });
  }
  function serialize<T>(action: () => Promise<T>): Promise<T> {
    const result = mutations.then(action);
    mutations = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  function attach(records: FinishSubscription[], pending: boolean): Watch {
    let decide!: Watch["decide"];
    const decision = new Promise<boolean>((resolve) => {
      decide = resolve;
    });
    const watch: Watch = {
      records,
      controller: new AbortController(),
      pending,
      decision,
      decide,
      // AIROOM-PATCH(wakeup-each): the gate starts waiting only if every record in the group awaits.
      awaiting: !pending && records.every((record) => record.awaitingTurn === true),
      reportTracker: createReportTracker({ remote: Boolean(records[0]!.serverId) }),
    };
    const group = watches.get(key(records[0]!)) ?? new Set<Watch>();
    changingAwaited(records[0]!.callerAgentId, () => {
      group.add(watch);
      watches.set(key(records[0]!), group);
    });
    if (!pending) decide(true);
    watch.task = run(watch, group).catch((error) =>
      deps.logger.error({ err: error }, "Finish subscription failed"),
    );
    tasks.add(watch.task);
    void watch.task.then(() => tasks.delete(watch.task!));
    return watch;
  }
  function stop(watch: Watch, group: Set<Watch>): void {
    watch.controller.abort();
    watch.decide(false);
    changingAwaited(watch.records[0]!.callerAgentId, () => {
      group.delete(watch);
      if (!group.size && watches.get(key(watch.records[0]!)) === group)
        watches.delete(key(watch.records[0]!));
    });
  }
  /**
   * A watch that ends without telling its caller leaves that caller's own watchers with no event:
   * the caller may have no work left now.
   */
  function recheckCallerOf(watch: Watch): void {
    const { callerAgentId } = watch.records[0]!;
    for (const group of watches.values())
      for (const watcher of group) {
        const record = watcher.records[0]!;
        if (record.childAgentId === callerAgentId && !record.serverId) watcher.recheck?.();
      }
  }
  async function remove(watch: Watch): Promise<void> {
    // Only IDs captured by this observer are eligible; newer registrations survive.
    for (const record of watch.records) await deps.store.remove(record.id);
  }
  /** A watch that supersedes its group's older ones once its prompt is dispatched. */
  function attachPending(record: FinishSubscription): FinishRegistration {
    const predecessors = [...(watches.get(key(record)) ?? [])];
    const watch = attach([record], true);
    const group = watches.get(key(record))!;
    function accept(): void {
      if (!watch.pending || closed) return;
      watch.pending = false;
      const superseded = predecessors.filter((prior) => !isUndelivered(prior));
      for (const prior of superseded) stop(prior, group);
      watch.decide(true);
      void serialize(async () => {
        for (const prior of superseded) await remove(prior);
      }).catch((error) =>
        deps.logger.error({ err: error }, "Failed to remove superseded finish subscriptions"),
      );
    }
    function reject(): Promise<void> {
      return serialize(async () => {
        if (isUndelivered(watch)) return;
        await remove(watch);
        stop(watch, group);
      });
    }
    return {
      accept,
      reject,
      followDispatch(dispatched) {
        void dispatched
          .then(
            () => accept(),
            (error) => {
              if (error instanceof AgentMessageWithdrawnError) return;
              return reject();
            },
          )
          .catch((error) =>
            deps.logger.error({ err: error }, "Failed to remove rejected finish subscription"),
          );
      },
    };
  }
  /** A subscription whose prompt is still queued waits for it, as it did before the restart. */
  function restore(records: FinishSubscription[]): void {
    const accepted: FinishSubscription[] = [];
    const queued: Array<{ record: FinishSubscription; dispatched: Promise<unknown> }> = [];
    for (const record of records) {
      if (record.undeliveredReason) {
        attach([record], false);
        continue;
      }
      const dispatched =
        !record.serverId && record.messageId
          ? deps.messages().dispatchOf(record.childAgentId, record.messageId)
          : undefined;
      if (dispatched) queued.push({ record, dispatched });
      else accepted.push(record);
    }
    if (accepted.length) attach(accepted, false);
    for (const { record, dispatched } of queued) attachPending(record).followDispatch(dispatched);
  }
  async function delay(signal: AbortSignal, attempt: number): Promise<void> {
    try {
      await pause(
        Math.min((deps.retryDelayMs ?? 1000) * 2 ** Math.min(attempt, 3), 5000),
        undefined,
        { signal },
      );
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }
  async function abortable<T>(operation: Promise<T>, signal: AbortSignal): Promise<T> {
    let abort!: () => void;
    const cancellation = new Promise<never>((_resolve, reject) => {
      abort = () => reject(signal.reason);
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });
    });
    try {
      return await Promise.race([operation, cancellation]);
    } finally {
      signal.removeEventListener("abort", abort);
    }
  }
  async function decisions(group: Set<Watch>): Promise<void> {
    // New candidates may arrive while an older dispatch decision is pending.
    while (true) {
      if (closed) return;
      const pending = [...group].filter((watch) => watch.pending);
      if (!pending.length) return;
      await Promise.all(pending.map((watch) => watch.decision));
    }
  }
  async function suppressed(
    record: FinishSubscription,
    result?: WaitForFinishResult,
  ): Promise<boolean> {
    if (!(await deps.callerIsActive(record.callerAgentId))) return true;
    if (!record.requireParentOwnership || !result?.final) return false;
    return !parented(record, result);
  }
  /**
   * AIROOM-PATCH(wakeup-each): the child's parent label names the caller on this server. Upstream's
   * `suppressed` reads it for a create watch; `owned` reads it for a re-arm.
   */
  function parented(record: FinishSubscription, result: WaitForFinishResult): boolean {
    if (!result.final) return false;
    const parent = getParentAddressFromLabels(
      result.final.labels,
      record.serverId ?? deps.serverId,
    );
    return parent?.agentId === record.callerAgentId && parent.serverId === deps.serverId;
  }
  /**
   * AIROOM-PATCH(wakeup-each): the child is the caller's own: its parent, or the agent that created
   * it, is the caller on this server. The creator mark names the direct creator only.
   */
  function owned(record: FinishSubscription, result: WaitForFinishResult | null): boolean {
    if (!result?.final) return false;
    if (parented(record, result)) return true;
    const creator = getCreatorAddressFromLabels(
      result.final.labels,
      record.serverId ?? deps.serverId,
    );
    return creator?.agentId === record.callerAgentId && creator.serverId === deps.serverId;
  }
  /** AIROOM-PATCH(wakeup-each) */
  async function childIsArchived(
    record: FinishSubscription,
    result: FinishObservationResult,
  ): Promise<boolean> {
    if (!result.final) return false;
    if (result.final.archivedAt) return true;
    return !record.serverId && ((await deps.childArchived?.(record.childAgentId)) ?? false);
  }
  function reasonFor(result: FinishObservationResult): FinishNotificationReason {
    if (result.reason === "host unreachable" || result.reason === "host removed")
      return result.reason;
    if (!result.final) return "is unavailable";
    if (result.final.status === "closed") return "was closed";
    if (result.status === "error") return "errored";
    if (result.status === "permission") return "needs permission";
    return result.reason ?? "finished";
  }
  /** Interim notices repeat, so each is its own message. */
  function noticeId(
    record: FinishSubscription,
    notice: Notice,
    permissionId: string | undefined,
  ): string | undefined {
    if (permissionId) return `${record.id}:permission:${permissionId}`;
    return notice.pendingWork ? undefined : `${record.id}:final`;
  }
  async function deliver(
    record: FinishSubscription,
    notice: Notice,
    permissions: Set<string>,
    signal: AbortSignal,
    continues?: boolean, // AIROOM-PATCH(wakeup-each): the watch re-arms after this notice.
  ): Promise<void> {
    const { reason, result } = notice;
    const requests = result?.final?.pendingPermissions ?? [];
    for (const id of permissions)
      if (!requests.some((request) => request.id === id)) permissions.delete(id);
    const acknowledgments: Promise<unknown>[] = [];
    for (const request of reason === "needs permission" ? requests : [undefined]) {
      if (signal.aborted) return;
      if (request && permissions.has(request.id)) continue;
      const title = result?.final?.title ?? record.childAgentId;
      const receipt = await deps.messages().enqueue({
        recipientId: record.callerAgentId,
        // A restart can observe the same outcome again while its notice is still queued.
        // Naming the notice after the outcome makes that the same message.
        messageId: noticeId(record, notice, request?.id),
        text: formatFinishNotificationBody({
          childAgentId: record.childAgentId,
          serverId: record.serverId ?? deps.serverId,
          title,
          reason,
          lastAssistantMessage: result?.lastMessage ?? null,
          permissionRequest: request,
          pendingWork: notice.pendingWork,
          followLimit: notice.followLimit,
          undeliveredMessageId: record.undeliveredReason ? record.messageId : undefined,
          continues, // AIROOM-PATCH(wakeup-each)
        }),
        source: {
          kind: "agent-notification",
          agentId: record.childAgentId,
          serverId: record.serverId ?? deps.serverId,
          title,
          event: finishNotificationEvents[reason],
        },
        // A finish report steers when the provider supports it and queues until turn end otherwise.
        activeTurnBehavior: "steer",
        unarchive: false,
      });
      const acknowledge = () => {
        if (request) permissions.add(request.id);
      };
      acknowledgments.push(
        receipt.dispatched.then(acknowledge, (error) => {
          // A withdrawn notice was removed on purpose. Sending it again would undo that.
          if (!(error instanceof DOMException) || error.name !== "AbortError") throw error;
          acknowledge();
        }),
      );
    }
    await abortable(Promise.all(acknowledgments), signal);
  }
  function delegationWatches(agentId: string): Watch[] {
    const matching: Watch[] = [];
    for (const group of watches.values())
      for (const watch of group)
        // AIROOM-PATCH(wakeup-each): a watch waiting for a turn will bring its caller nothing.
        if (watch.records[0]!.callerAgentId === agentId && !watch.awaiting) matching.push(watch);
    return matching;
  }
  function delegations(agentId: string): FinishSubscription[] {
    return delegationWatches(agentId).map((watch) => watch.records[0]!);
  }
  function delegates(agentId: string): boolean {
    return registering.has(agentId) || delegations(agentId).length > 0;
  }
  /**
   * Whether one of the agent's delegations can still bring it a notice. A delegate that has settled
   * is about to report; a delegate that only waits on agents in `chain` never will, so agents that
   * wait on each other settle together.
   */
  function awaitsDelegates(agentId: string, chain: Set<string>, observer?: Watch): boolean {
    if (registering.has(agentId)) return true;
    chain.add(agentId);
    return delegationWatches(agentId).some((watch) => {
      const delegation = watch.records[0]!;
      // A remote delegate's work is known only to its host.
      if (delegation.serverId) return true;
      const delegate = delegation.childAgentId;
      if (chain.has(delegate)) return false;
      const awaits =
        deps.pendingWork(delegation).length > 0 ||
        delegations(delegate).length === 0 ||
        awaitsDelegates(delegate, chain, observer);
      if (awaits && watch.finishing && observer) {
        watch.recheckOnStop ??= new Set();
        watch.recheckOnStop.add(observer);
      }
      return awaits;
    });
  }
  /** Everything that will start the child's next turn by itself. */
  function pendingWork(record: FinishSubscription, observer?: Watch): PendingWork[] {
    const work = [...deps.pendingWork(record)];
    // A remote child's own subscriptions live on its host.
    if (!record.serverId && awaitsDelegates(record.childAgentId, new Set(), observer))
      work.push("delegated agents");
    return work;
  }
  async function run(watch: Watch, group: Set<Watch>): Promise<void> {
    const signal = watch.controller.signal;
    if (!(await watch.decision) || signal.aborted) return;
    // AIROOM-PATCH(wakeup-each): `let`, because a re-arm gives the watch a fresh record.
    let record = {
      ...watch.records[0]!,
      requireParentOwnership: watch.records.every(
        (intent) => intent.requireParentOwnership === true,
      ),
    };
    async function end(notified: boolean): Promise<true> {
      await remove(watch);
      stop(watch, group);
      if (!notified) recheckCallerOf(watch);
      else if (watch.recheckOnStop?.size) {
        for (const watcher of watch.recheckOnStop) watcher.recheck?.();
      }
      return true;
    }
    // AIROOM-PATCH(wakeup-each): the gate. Open delivers the cycle's first terminal, as upstream's
    // watch does; waiting delivers only a terminal that follows an observed turn. The stored
    // records hold the waiting state, so a restart cannot read an idle child as a finish.
    let open = !watch.records.every((intent) => intent.awaitingTurn === true);
    let storedAwaiting = !open;
    // AIROOM-PATCH(wakeup-each): a followed cycle saw its turn end, so its gate is open whatever
    // the stamps say: upstream's follow reads a work change as the child settling.
    let followed = watch.records.some((intent) => intent.followingSince !== undefined);
    // AIROOM-PATCH(wakeup-each): a turn observed while the stored records await one owes a write
    // of the records without the field, so a stop mid-turn recovers a gate that delivers. The
    // obligation holds until a write lands or a re-arm settles the records itself: a failed
    // write is retried, and a graceful close makes one last attempt.
    let gateOwed = false;
    let opening: Promise<void> | undefined;
    /** AIROOM-PATCH(wakeup-each): in place, so `following` always holds the current records. */
    function replaceRecords(next: FinishSubscription[]): void {
      watch.records.splice(0, watch.records.length, ...next);
    }
    async function writeGateOpen(): Promise<void> {
      await serialize(async () => {
        if (signal.aborted || !gateOwed) return;
        const opened = watch.records.map((intent) => gated(intent, false));
        for (const intent of opened) await deps.store.put(intent);
        replaceRecords(opened);
        storedAwaiting = false;
        gateOwed = false;
      });
    }
    async function openGate(): Promise<void> {
      for (let attempt = 0; gateOwed && !signal.aborted; attempt++) {
        try {
          await writeGateOpen();
        } catch (error) {
          if (attempt === 0)
            deps.logger.warn(
              { err: error, subscription: record.id },
              "Failed to open finish gate; retrying",
            );
          await delay(signal, attempt);
        }
      }
    }
    function turnObserved(): void {
      markAwaiting(watch, false);
      if (!storedAwaiting) return;
      gateOwed = true;
      opening ??= openGate().finally(() => {
        opening = undefined;
      });
    }
    /** AIROOM-PATCH(wakeup-each): a watch that starts waiting may have been its caller's last work. */
    function setAwaiting(awaiting: boolean): void {
      const started = awaiting && !watch.awaiting;
      markAwaiting(watch, awaiting);
      if (started) recheckCallerOf(watch);
    }
    watch.flushGate = async () => {
      if (!gateOwed) return;
      await writeGateOpen().catch((error) =>
        deps.logger.warn({ err: error, subscription: record.id }, "Failed to open finish gate"),
      );
    };
    /**
     * AIROOM-PATCH(wakeup-each): the follow's own write, serialized and abort-checked like every
     * other write of this watch, so a supersession is never undone by it. A followed
     * child has ended a turn, so the write also opens the gate.
     */
    const followStore: Pick<FinishSubscriptionStore, "put"> = {
      put: (intent) =>
        serialize(async () => {
          signal.throwIfAborted();
          const next = gated(intent, false);
          await deps.store.put(next);
          const index = watch.records.findIndex((kept) => kept.id === next.id);
          if (index >= 0) watch.records[index] = next;
          if (watch.records.every((kept) => kept.awaitingTurn !== true)) {
            storedAwaiting = false;
            gateOwed = false;
          }
          followed = true;
        }),
    };
    /** AIROOM-PATCH(wakeup-each): one follow per cycle; a re-arm starts the next one. */
    function createCycle() {
      return createFollowing({
        records: watch.records,
        store: followStore,
        limitMs: deps.followLimitMs ?? DEFAULT_FOLLOW_LIMIT_MS,
        pendingWork: () => pendingWork(record, watch),
        isTurnRunning: () => deps.isTurnRunning?.(record) ?? false,
        reportedToCaller: () => watch.reportTracker.isReported(),
        onTurnCompleted: () => watch.reportTracker.onActivity({ type: "turn_completed" }),
        reasonFor,
      });
    }
    // AIROOM-PATCH(wakeup-each): `let`, re-created by each re-arm; a closure notice has no follow.
    let following = record.undeliveredReason ? undefined : createCycle();
    watch.recheck = () => following?.recheck();
    /**
     * AIROOM-PATCH(wakeup-each): a settled watch of a child the caller owns waits for the child's
     * next turn instead of ending. Serialized behind registration and supersession, and
     * abort-checked, so a superseded watch's late write cannot bring back a record that `accept`
     * removed. The re-armed record carries no `followingSince`, so the follow limit never runs on
     * a watch that is only idle, and no `messageId`, because the message it named has been
     * delivered. It takes a fresh id, one per outcome so a retry after a failed removal rewrites
     * the same record: upstream names a final notice after its record, and the next cycle's
     * notice is another message.
     */
    async function rearm(id: string): Promise<void> {
      await serialize(async () => {
        if (signal.aborted) return;
        // A kept read that already took a terminal after a turn holds that turn: the record stays
        // open, so a restart before its delivery still reads it.
        const turnHeld = () =>
          (observation?.turnPending?.() ?? false) || reading?.value?.turnObserved === true;
        const awaitingTurn = !turnHeld();
        const {
          requireParentOwnership: _captured,
          followingSince: _followed,
          messageId: _delivered,
          ...kept
        } = watch.records[0]!;
        const next = gated(
          {
            ...kept,
            id,
            ...(record.requireParentOwnership ? { requireParentOwnership: true } : {}),
          },
          awaitingTurn,
        );
        await deps.store.put(next);
        for (const previous of watch.records) await deps.store.remove(previous.id);
        replaceRecords([next]);
        record = { ...record, id: next.id };
        delete record.messageId;
        // After a re-arm each queued terminal is judged by its own turn stamp, never by a turn
        // that is merely pending: a repeat of the settled turn can still be queued ahead of a
        // later turn's finish.
        open = false;
        followed = false;
        storedAwaiting = awaitingTurn;
        gateOwed = false;
        following = createCycle();
        setAwaiting(awaitingTurn);
        // A turn observed while the write was in flight opens the gate again, the kept read's
        // terminal of such a turn included: by then that read has consumed the turn.
        if (awaitingTurn && turnHeld()) turnObserved();
      });
    }
    /** AIROOM-PATCH(wakeup-each): a terminal the waiting gate drops: silent, and the watch stays armed. */
    function gatedOut(result: FinishObservationResult): boolean {
      if (!result.final || result.status === "permission" || open || followed) return false;
      // The buffer never stamps a work change as following a turn: it is no turn end.
      return !result.turnObserved;
    }
    /**
     * AIROOM-PATCH(wakeup-each): a settled `finished` (the follow limit's included, and one left
     * silent because the child already reported to the caller) or a `was closed` of a child that
     * is not archived re-arms when the child is the caller's own, as it stands when this is
     * decided (`childNow`): a detach, a reparent or a label patch since the terminal counts.
     * Every other outcome keeps upstream's remove-and-stop. Decided before delivery, so the notice
     * can say which, and again before the re-arm's write.
     */
    async function rearms(decision: Decision, outcome: FollowOutcome): Promise<boolean> {
      if (!decision.done) return false;
      const { notice } = decision;
      if (notice && notice.reason !== "finished" && notice.reason !== "was closed") return false;
      let known = outcome === FOLLOW_LIMIT ? null : outcome;
      if (notice) known = notice.result;
      const child = await childNow(known);
      if (child && (await childIsArchived(record, child))) return false;
      return owned(record, child);
    }
    /**
     * AIROOM-PATCH(wakeup-each): the child as it stands now, read through the observation. A
     * terminal carries the labels of its own moment, and the follow holds the last terminal it
     * decided, which a watch recovered while following never saw; `known` stands in only when the
     * observation has no state of the child at all.
     */
    async function childNow(
      known: FinishObservationResult | null,
    ): Promise<FinishObservationResult | null> {
      const final = observation?.state ? await abortable(observation.state(), signal) : null;
      if (!final) return known;
      return known
        ? { ...known, final }
        : { status: "idle", final, lastMessage: null, error: null };
    }
    const permissions = new Set<string>();
    let observation: FinishObservationSession | undefined;
    /**
     * AIROOM-PATCH(wakeup-each): a read of the observation that lost `following.next`'s race to
     * the follow limit or a recheck. It is kept for the next outcome: a fresh read beside it would
     * leave it to take the child's next terminal unseen, once the watch re-arms.
     */
    let reading: HeldRead | undefined;
    /** One outcome and how far it got. Retries resume it: nothing is lost or sent twice. */
    let current:
      | {
          outcome?: FollowOutcome;
          decision?: Decision;
          sent: boolean;
          rearms?: boolean; // AIROOM-PATCH(wakeup-each)
          rearmId?: string; // AIROOM-PATCH(wakeup-each)
        }
      | undefined = record.undeliveredReason
      ? {
          decision: {
            notice: {
              reason: record.undeliveredReason === "deleted" ? "was deleted" : "was archived",
              result: null,
            },
            done: true,
          },
          sent: false,
        }
      : undefined;
    let remoteFailures = 0;
    let retries = 0;
    let warned = false;
    async function observeNext(): Promise<FollowOutcome | undefined> {
      try {
        if (!observation) {
          observation = await deps.open(record, signal, watch.reportTracker);
          observation.onTurn?.(turnObserved); // AIROOM-PATCH(wakeup-each)
        }
        // AIROOM-PATCH(wakeup-each): the read a limit or a recheck won over stays the next one.
        if (!reading) {
          const read: HeldRead = {
            promise: abortable(observation.next(), signal).then((value) => {
              read.value = value;
              return value;
            }),
          };
          read.promise.catch(() => undefined);
          reading = read;
        }
        const read = reading;
        const result = await following!.next(read.promise, signal);
        if (result === read.value) reading = undefined;
        remoteFailures = 0;
        return result;
      } catch (error) {
        // AIROOM-PATCH(wakeup-each): a turn the closing observation saw stays observed, one it saw
        // while closing included, so it is read once the close has settled.
        const closing = observation;
        await closing?.close();
        if (closing?.turnPending?.()) open = true;
        observation = undefined;
        reading = undefined; // AIROOM-PATCH(wakeup-each)
        signal.throwIfAborted();
        if (!(error instanceof HostObservationError) || !record.serverId) throw error;
        if (error.reason === "connecting") return undefined;
        if (error.reason === "unreachable" && ++remoteFailures < 3) return undefined;
        // Host visibility ends this subscription; it says nothing about child completion.
        return {
          status: "error",
          final: null,
          lastMessage: null,
          error: null,
          reason: error.reason === "removed" ? "host removed" : "host unreachable",
        };
      }
    }
    async function decide(
      outcome: FollowOutcome,
    ): Promise<{ decision: Decision; rearms: boolean } | "suppressed" | "gated"> {
      // A queued follow-up cannot start until the current permission is answered.
      // Its pending registration must not hold the running turn's checkpoint.
      if (outcome === FOLLOW_LIMIT || outcome.status !== "permission" || watch.pending)
        await decisions(group);
      signal.throwIfAborted();
      if (await suppressed(record, outcome === FOLLOW_LIMIT ? undefined : outcome))
        return "suppressed";
      // AIROOM-PATCH(wakeup-each): an archived child needs no turn: it reads `was closed` and
      // disarms. Any other terminal the waiting gate drops is silent. At the limit, ownership and
      // archive state are the child's own.
      if (outcome !== FOLLOW_LIMIT) {
        if (await childIsArchived(record, outcome))
          return {
            decision: { notice: { reason: "was closed", result: outcome }, done: true },
            rearms: false,
          };
        if (gatedOut(outcome)) return "gated";
      }
      const decision = await following!.decide(outcome);
      return { decision, rearms: await rearms(decision, outcome) }; // AIROOM-PATCH(wakeup-each)
    }
    /** Handles one outcome. Returns true once the subscription has ended. */
    async function step(): Promise<boolean> {
      if (!current?.sent && (await suppressed(record))) return end(false);
      if (!current) {
        const outcome = await observeNext();
        if (!outcome) {
          await delay(signal, retries++);
          return false;
        }
        current = { outcome, sent: false };
      }
      signal.throwIfAborted();
      let { decision } = current;
      if (!decision) {
        const decided = await decide(current.outcome!);
        if (decided === "suppressed") return end(false);
        if (decided === "gated") {
          // AIROOM-PATCH(wakeup-each): still waiting, unless a turn came after this terminal.
          setAwaiting(!(observation?.turnPending?.() ?? false));
          current = undefined;
          return false;
        }
        markAwaiting(watch, false); // AIROOM-PATCH(wakeup-each): an outcome is held
        decision = decided.decision;
        current = { ...current, decision, rearms: decided.rearms };
      }
      const { notice, done } = decision;
      if (done) watch.finishing = true;
      if (notice && !current.sent) {
        // AIROOM-PATCH(wakeup-each): the notice says whether the watch re-arms after it.
        await deliver(record, notice, permissions, signal, current.rearms === true);
        signal.throwIfAborted();
        current.sent = true;
      }
      // A removal failure retries only the commit, never the already accepted callback.
      if (done) {
        // AIROOM-PATCH(wakeup-each): a storage failure retries only the re-arm, as above. Ownership
        // is read again first: a detach while the caller had not yet taken the notice ends it.
        if (!current.rearms || !(await rearms(decision, current.outcome!)))
          return end(notice !== undefined);
        current.rearmId ??= randomUUID();
        await rearm(current.rearmId);
      }
      current = undefined;
      retries = 0;
      warned = false;
      return false;
    }
    try {
      while (!signal.aborted) {
        try {
          if (await step()) return;
        } catch (error) {
          if (signal.aborted) return;
          // Delivery and storage failures retain the captured outcome and durable intent.
          // They do not spend the remote-observation budget or change the child's outcome.
          if (!warned) {
            deps.logger.warn(
              { err: error, subscription: record.id },
              "Retrying finish subscription",
            );
            warned = true;
          }
          await delay(signal, retries++);
        }
      }
    } finally {
      await observation?.close();
    }
  }

  return {
    hasPendingForCaller(agentId) {
      return recovering || delegates(agentId);
    },
    awaitedCount,
    onAwaitedChange(listener) {
      awaitedListeners.add(listener);
      return () => awaitedListeners.delete(listener);
    },
    start: () =>
      serialize(async () => {
        ensureMessageSubscription();
        const groups = new Map<string, FinishSubscription[]>();
        for (const stored of await deps.store.list()) {
          const recoveredReason =
            !stored.undeliveredReason && stored.messageId
              ? recoveredClosures.get(stored.messageId)
              : undefined;
          const record: FinishSubscription = recoveredReason
            ? { ...stored, undeliveredReason: recoveredReason }
            : stored;
          const records = groups.get(key(record)) ?? [];
          records.push(record);
          groups.set(key(record), records);
        }
        recoveredClosures.clear();
        for (const records of groups.values()) restore(records);
        recovering = false;
      }),
    register: (input, pendingDispatch = false) => {
      registering.set(input.callerAgentId, (registering.get(input.callerAgentId) ?? 0) + 1);
      return serialize(async () => {
        if (closed) throw new Error("Finish subscriptions are closed");
        ensureMessageSubscription();
        const record: FinishSubscription = {
          ...input,
          serverId: normalizeServerId(input.serverId),
          id: randomUUID(),
        };
        await deps.store.put(record);
        const registration = attachPending(record);
        if (!pendingDispatch) registration.accept();
        return registration;
      }).finally(() => {
        const remaining = registering.get(input.callerAgentId)! - 1;
        if (remaining) registering.set(input.callerAgentId, remaining);
        else registering.delete(input.callerAgentId);
      });
    },
    withdraw: (messageId) =>
      serialize(async () => {
        for (const record of await deps.store.list())
          if (record.messageId === messageId) await deps.store.remove(record.id);
        for (const group of watches.values())
          for (const watch of group) {
            const kept = watch.records.filter((record) => record.messageId !== messageId);
            if (kept.length === watch.records.length) continue;
            if (kept.length) {
              watch.records.splice(0, watch.records.length, ...kept);
              continue;
            }
            stop(watch, group);
            recheckCallerOf(watch);
          }
      }),
    recipientClosed: (messageId, reason) =>
      serialize(async () => {
        if (closed) return;
        const matchedWatches: Array<{ watch: Watch; record: FinishSubscription }> = [];
        for (const group of watches.values()) {
          for (const watch of group) {
            if (!watch.pending) continue;
            const record = watch.records.find(
              (entry) => entry.messageId === messageId && !entry.undeliveredReason,
            );
            if (record) matchedWatches.push({ watch, record });
          }
        }
        if (matchedWatches.length) {
          for (const { watch, record } of matchedWatches) {
            const updated: FinishSubscription = { ...record, undeliveredReason: reason };
            try {
              await deps.store.put(updated);
            } catch (error) {
              deps.logger.warn(
                { err: error, subscription: record.id, messageId, reason },
                "Could not persist closure reason for finish subscription; delivering live",
              );
            }
            const index = watch.records.indexOf(record);
            if (index >= 0) watch.records[index] = updated;
            watch.pending = false;
            watch.decide(true);
          }
          return;
        }
        if (recovering) {
          recoveredClosures.set(messageId, reason);
          try {
            for (const record of await deps.store.list()) {
              if (record.messageId === messageId && !record.undeliveredReason) {
                await deps.store.put({ ...record, undeliveredReason: reason });
              }
            }
          } catch (error) {
            deps.logger.warn(
              { err: error, messageId, reason },
              "Could not persist recovered closure reason for finish subscription",
            );
          }
        }
      }),
    async close() {
      closed = true;
      unsubscribeEnqueued?.();
      unsubscribeEnqueued = undefined;
      await mutations;
      // AIROOM-PATCH(wakeup-each): a gate-open write still owed gets one last attempt first.
      for (const group of watches.values()) for (const watch of group) await watch.flushGate?.();
      for (const group of watches.values())
        for (const watch of group) {
          watch.controller.abort();
          watch.decide(false);
        }
      await mutations;
      await Promise.all(tasks);
      await deps.store.list();
      // Dispatch may still be pending. The delivery owner drains it after observers stop.
    },
  };
}

export { createFinishObservation } from "./internal/observation.js";
