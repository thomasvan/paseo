// AIROOM-PATCH(wakeup-each): a caller hears every finish of a long-lived child, exactly once, across
// restarts. These rows drive `createFinishSubscriptions` on the real JSON store, observing through
// the real `openFinishObservation` over a child fake that publishes what the local observer does.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { afterEach, expect, test } from "vitest";
import type { WaitForFinishResult } from "@getpaseo/client/internal/daemon-client";
import type { AgentStreamEvent } from "../agent-sdk-types.js";
import type { HostObservation } from "../host-operations/index.js";
import { buildStoredAgentPayload } from "../agent-projections.js";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { openFinishObservation } from "./internal/observation-stream.js";
import {
  createFinishSubscriptions,
  createJsonFinishSubscriptionStore,
  type FinishMessages,
  type FinishSubscription,
  type FinishSubscriptionStore,
  type FinishSubscriptions,
  type PendingWork,
} from "./index.js";

type Status = "idle" | "running" | "initializing" | "closed" | "error";
type Handler = Parameters<HostObservation["observe"]>[1];

/** One child as one daemon sees it: live in memory, or only its stored record after a restart. */
class Child implements HostObservation {
  handlers = new Set<Handler>();
  waiting: Array<(result: WaitForFinishResult) => void> = [];
  turns = 0;
  /** Changed in place, the way a detach or a label patch of an idle child is: nothing publishes. */
  labels: Record<string, string> = { "paseo.parent-agent-id": "parent" };
  constructor(
    public status: Status,
    public live = true,
    public last = "stored answer",
  ) {}
  snapshot() {
    return buildStoredAgentPayload(
      {
        id: "child",
        provider: "codex",
        cwd: "/tmp",
        title: "Child",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
        labels: this.labels,
        lastStatus: this.status,
        // Prompted only by agents: every send projects to a tool call, never a user message.
        lastUserMessageAt: null,
        // The live closed payload carries no archive stamp; storage does.
        archivedAt: null,
      },
      ["codex"],
      (_provider, own) => own ?? {},
    );
  }
  result(): WaitForFinishResult {
    return {
      status: this.status === "error" ? "error" : "idle",
      final: this.snapshot(),
      lastMessage: this.last,
      error: null,
    };
  }
  async wait() {
    if (this.status !== "running") return this.result();
    return new Promise<WaitForFinishResult>((resolve) => this.waiting.push(resolve));
  }
  /** The child as it stands, as the host reads it. */
  async current() {
    return this.snapshot();
  }
  /** The observer's error callback, as the host is given it. */
  failObservation?: (error: unknown) => void;
  /** While set, releasing an observation waits for it, with the observation's handler still live. */
  releasing?: Promise<void>;
  async observe(
    _id: string,
    handler: Handler,
    _signal: AbortSignal,
    onError: (error: unknown) => void,
  ) {
    this.failObservation = onError;
    this.handlers.add(handler);
    // As `internal/observation.ts`: a live child opens with a synthetic `turn_started` that
    // carries no turnId; a stored one publishes its stored payload.
    if (this.live) handler(this.snapshot(), { type: "turn_started", provider: "codex" }, this.last);
    else handler(this.snapshot(), undefined, this.last);
    return async () => {
      await this.releasing;
      this.handlers.delete(handler);
    };
  }
  emit(event?: AgentStreamEvent) {
    for (const handler of this.handlers) handler(this.snapshot(), event, this.last);
  }
  /** A turn, whatever started it: `agent_state` running, then `turn_started` with its id. */
  start() {
    this.live = true;
    this.status = "running";
    this.emit();
    this.emit({ type: "turn_started", provider: "codex", turnId: `turn-${++this.turns}` });
  }
  settle(event: AgentStreamEvent, message: string) {
    this.last = message;
    this.status = "idle";
    this.emit(event);
    for (const resolve of this.waiting.splice(0)) resolve(this.result());
  }
  finish(message: string) {
    this.settle({ type: "turn_completed", provider: "codex" }, message);
  }
  cancel(message: string) {
    this.settle({ type: "turn_canceled", provider: "codex", reason: "interrupted" }, message);
  }
  /**
   * A history read loads the session: its registration publishes `agent_state` initializing, and
   * the idle state it settles in is not published, because the local observer drops idle states.
   */
  load() {
    this.live = true;
    this.status = "initializing";
    this.emit();
    this.status = "idle";
  }
  /** `agent_state` with a non-idle lifecycle. */
  become(status: "closed" | "error") {
    this.status = status;
    this.emit();
  }
}

function deferred<T>() {
  return Promise.withResolvers<T>();
}
class Delivery implements FinishMessages {
  prompts: string[] = [];
  ids: Array<string | undefined> = [];
  acknowledgments: Array<ReturnType<typeof deferred<"steered">>> = [];
  async enqueue(message: Parameters<FinishMessages["enqueue"]>[0]) {
    this.prompts.push(message.text);
    this.ids.push(message.messageId);
    const acknowledgment = deferred<"steered">();
    this.acknowledgments.push(acknowledgment);
    return {
      status: "queued" as const,
      messageId: "notice",
      activeTurnBehavior: "queue" as const,
      guidance: "",
      dispatched: acknowledgment.promise,
    };
  }
  ack(index: number) {
    this.acknowledgments[index]!.resolve("steered");
  }
  dispatchOf(_recipientId: string, messageId: string) {
    return queuedDispatches.get(messageId);
  }
  hasPending() {
    return false;
  }
  onEnqueued() {
    return () => {};
  }
  async waitForDispatch() {}
}

/** A message still queued at a daemon's start, as the delivery's durable queue reports it. */
const queuedDispatches = new Map<string, Promise<unknown>>();
const homes: string[] = [];
const services: FinishSubscriptions[] = [];
afterEach(async () => {
  queuedDispatches.clear();
  for (const service of services.splice(0)) await service.close();
  await Promise.all(
    homes.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});
async function home() {
  const directory = await mkdtemp(join(tmpdir(), "finish-wakeup-each-"));
  homes.push(directory);
  return directory;
}
async function stored(directory: string): Promise<FinishSubscription[]> {
  try {
    return JSON.parse(await readFile(join(directory, "finish-subscriptions.json"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
/** One daemon instance on `directory`. */
async function daemon(
  directory: string,
  child: Child,
  wrap: (store: FinishSubscriptionStore) => FinishSubscriptionStore = (store) => store,
  retryDelayMs = 1,
  followLimitMs?: number,
) {
  const delivery = new Delivery();
  const state = {
    callerActive: true,
    childArchived: false,
    /** The child's pending work, as the local host reports it at each turn end. */
    work: [] as PendingWork[],
  };
  const service = createFinishSubscriptions({
    store: wrap(createJsonFinishSubscriptionStore(directory)),
    messages: () => delivery,
    open: (record, signal) =>
      openFinishObservation({ use: async (_server, action) => action(child) }, record, signal),
    pendingWork: () => state.work,
    callerIsActive: async () => state.callerActive,
    childArchived: async () => state.childArchived,
    serverId: "origin",
    logger: createTestLogger(),
    retryDelayMs,
    ...(followLimitMs === undefined ? {} : { followLimitMs }),
  });
  services.push(service);
  await service.start();
  return { directory, child, delivery, service, state };
}
type Daemon = Awaited<ReturnType<typeof daemon>>;
const intent = { callerAgentId: "parent", childAgentId: "child" };
async function until(check: () => boolean) {
  await expect.poll(check).toBe(true);
}
async function storedAwaiting(directory: string) {
  await expect
    .poll(async () => stored(directory))
    .toEqual([expect.objectContaining({ ...intent, awaitingTurn: true })]);
}
async function storedOpen(directory: string) {
  await expect
    .poll(async () => (await stored(directory)).map((record) => "awaitingTurn" in record))
    .toEqual([false]);
}
/** Registers a watch on a running child and delivers its first finish, unacknowledged. */
async function firstFinish(d: Daemon) {
  await d.service.register(intent);
  await until(() => d.child.handlers.size === 1);
  d.child.finish("first answer");
  await until(() => d.delivery.prompts.length === 1);
  expect(d.delivery.prompts[0]).toContain("Agent child (Child) finished.");
}
/** As `firstFinish`, then acknowledged: the watch re-arms and awaits the next turn. */
async function rearmed(directory?: string) {
  const d = await daemon(directory ?? (await home()), new Child("running"));
  await firstFinish(d);
  d.delivery.ack(0);
  await storedAwaiting(d.directory);
  return d;
}
/** A new turn and its finish, after which `count` notices are expected. */
async function sentinel(d: Daemon, count: number) {
  d.child.start();
  d.child.finish("sentinel answer");
  await until(() => d.delivery.prompts.length === count);
  expect(d.delivery.prompts[count - 1]).toContain("finished.");
  expect(d.delivery.prompts[count - 1]).toContain("sentinel answer");
}

test("every finish notifies", async () => {
  const d = await rearmed();
  d.child.start();
  d.child.finish("second answer");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("finished.");
  expect(d.delivery.prompts[1]).toContain("second answer");
  // Each cycle's final notice is its own message: a reused id would be one timeline row.
  expect(d.delivery.ids[1]).not.toBe(d.delivery.ids[0]);
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  await sentinel(d, 3);
});

test("a repeated completion sends nothing", async () => {
  const d = await rearmed();
  d.child.emit({ type: "turn_completed", provider: "codex" });
  await sentinel(d, 2);
});

test("a cancel after a finish sends nothing", async () => {
  const d = await rearmed();
  d.child.cancel("first answer");
  await sentinel(d, 2);
  expect(await stored(d.directory)).toHaveLength(1);
});

test("an archived caller disarms and empties the store", async () => {
  const d = await rearmed();
  d.state.callerActive = false;
  d.child.emit({ type: "turn_completed", provider: "codex" });
  await expect.poll(async () => stored(d.directory)).toEqual([]);
  expect(d.delivery.prompts).toHaveLength(1);
});

test.each([
  { variant: "crash", stop: async (_d: Daemon) => {} },
  { variant: "graceful stop", stop: (d: Daemon) => d.service.close() },
])(
  "the agent-prompted cut-off ($variant): a turn started after a finish recovers as one `was closed`",
  async ({ stop }) => {
    // 1. The child runs and goes idle, never stamping lastUserMessageAt; the finish re-arms.
    const first = await rearmed();
    expect(first.child.snapshot().lastUserMessageAt).toBeNull();
    // 2. An agent-sourced prompt starts a turn: the gate opens in the stored record.
    first.child.start();
    await storedOpen(first.directory);
    // 3. The daemon stops mid-turn.
    await stop(first);
    // 4. Recovery reads the stored child: closed, not archived, no user message.
    const second = await daemon(first.directory, new Child("closed", false));
    await until(() => second.delivery.prompts.length === 1);
    expect(second.delivery.prompts[0]).toContain("Agent child (Child) was closed.");
    second.delivery.ack(0);
    await storedAwaiting(second.directory);
    expect(second.delivery.prompts).toHaveLength(1);
    await second.service.close();
    // Reopening the same stored `closed` sends nothing.
    const third = await daemon(first.directory, new Child("closed", false));
    await sentinel(third, 1);
  },
);

test.each(["closed", "idle"] as const)(
  "after an acknowledged finish, a stored %s child that is not archived sends nothing and keeps one record",
  async (status) => {
    const first = await rearmed();
    await first.service.close();
    const second = await daemon(first.directory, new Child(status, false));
    await until(() => second.child.handlers.size === 1);
    expect(await stored(second.directory)).toHaveLength(1);
    await sentinel(second, 1);
  },
);

test("a group holding a re-armed record and a fresh registration delivers the stored closed", async () => {
  const first = await rearmed();
  // A follow-up registered before its prompt was queued; the daemon stops before dispatch.
  await first.service.register(intent, true);
  expect(await stored(first.directory)).toHaveLength(2);
  await first.service.close();
  const second = await daemon(first.directory, new Child("closed", false));
  await until(() => second.delivery.prompts.length === 1);
  expect(second.delivery.prompts[0]).toContain("was closed.");
  second.delivery.ack(0);
  await storedAwaiting(second.directory);
});

test("a record without the field, as upstream wrote it, delivers its first terminal", async () => {
  const directory = await home();
  await writeFile(
    join(directory, "finish-subscriptions.json"),
    JSON.stringify([{ id: "written-by-upstream", ...intent }]),
  );
  const d = await daemon(directory, new Child("closed", false));
  await until(() => d.delivery.prompts.length === 1);
  expect(d.delivery.prompts[0]).toContain("was closed.");
  d.delivery.ack(0);
  await expect
    .poll(async () => stored(directory))
    .toEqual([{ id: expect.any(String), ...intent, awaitingTurn: true }]);
});

test("a turn observed before the previous finish is acknowledged leaves the record open", async () => {
  const writes: FinishSubscription[] = [];
  const d = await daemon(await home(), new Child("running"), (store) => ({
    ...store,
    put(record) {
      writes.push(record);
      return store.put(record);
    },
  }));
  await firstFinish(d);
  d.child.start();
  d.delivery.ack(0);
  d.child.finish("second answer");
  // The second notice follows the re-arm, so the record below is the re-armed one.
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  const records = await stored(d.directory);
  expect(records).toHaveLength(1);
  expect(records[0]).not.toHaveProperty("awaitingTurn");
  // Never written as waiting, not even for a moment: the turn was known before the re-arm.
  expect(writes.map((record) => "awaitingTurn" in record)).toEqual([false, false]);
});

test("a synthetic open on an idle child sends nothing, and the gate stays waiting", async () => {
  const first = await rearmed();
  await first.service.close();
  // A reattach to a live idle child: the open event has no turnId and the wait returns idle.
  const second = await daemon(first.directory, new Child("idle", true));
  await until(() => second.child.handlers.size === 1);
  await until(() => !second.service.hasPendingForCaller("parent"));
  await storedAwaiting(second.directory);
  await sentinel(second, 1);
});

test("a history load of an acknowledged idle child keeps the gate waiting, and a crash restart sends nothing", async () => {
  const first = await rearmed();
  first.child.load();
  // Registration is serialized behind any gate write, so once this rejected registration settles,
  // the store holds what a crash right now would leave.
  await (await first.service.register({ ...intent, callerAgentId: "barrier" }, true)).reject();
  const left = await stored(first.directory);
  // The crash: no close. Recovery reads the stored idle child.
  const second = await daemon(first.directory, new Child("idle", false));
  await until(() => second.child.handlers.size === 1);
  await sentinel(second, 1);
  expect(left).toEqual([expect.objectContaining({ ...intent, awaitingTurn: true })]);
  // The load holds no outcome, so it does not pin the caller either.
  expect(first.service.hasPendingForCaller("parent")).toBe(false);
});

test("a stored child loaded to run a prompt opens the gate on the run, and its finish is delivered", async () => {
  const first = await rearmed();
  await first.service.close();
  const second = await daemon(first.directory, new Child("closed", false));
  await until(() => second.child.handlers.size === 1);
  second.child.load();
  second.child.start();
  await storedOpen(second.directory);
  second.child.finish("loaded answer");
  await until(() => second.delivery.prompts.length === 1);
  expect(second.delivery.prompts[0]).toContain("finished.");
  expect(second.delivery.prompts[0]).toContain("loaded answer");
});

test("a remote turn_started with a turnId whose re-fetched snapshot reads idle opens the gate, and its finish is delivered", async () => {
  const d = await rearmed();
  // A remote host re-fetches the snapshot per event; a fast turn already reads idle.
  d.child.emit({ type: "turn_started", provider: "codex", turnId: "remote-turn" });
  await storedOpen(d.directory);
  d.child.last = "remote answer";
  d.child.emit({ type: "turn_completed", provider: "codex" });
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("remote answer");
});

test("a close of a child that is not archived during an observed turn sends `was closed` and stays armed", async () => {
  const d = await rearmed();
  d.child.start();
  d.child.become("closed");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("was closed.");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
});

test.each(["while the gate waits", "mid-turn"] as const)(
  "an archived child sends `was closed` and empties the store (%s)",
  async (when) => {
    const d = await rearmed();
    if (when === "mid-turn") d.child.start();
    // Archive writes storage first, then closes the runtime, whose payload reads not archived.
    d.state.childArchived = true;
    d.child.become("closed");
    await until(() => d.delivery.prompts.length === 2);
    expect(d.delivery.prompts[1]).toContain("was closed.");
    d.delivery.ack(1);
    await expect.poll(async () => stored(d.directory)).toEqual([]);
  },
);

test.each([
  { outcome: "errored", end: (child: Child) => child.become("error") },
  { outcome: "was canceled", end: (child: Child) => child.cancel("partial answer") },
])(
  "a turn that ends $outcome after a re-arm is delivered and disarms",
  async ({ outcome, end }) => {
    const d = await rearmed();
    d.child.start();
    end(d.child);
    await until(() => d.delivery.prompts.length === 2);
    expect(d.delivery.prompts[1]).toContain(outcome);
    d.delivery.ack(1);
    await expect.poll(async () => stored(d.directory)).toEqual([]);
  },
);

test("a follow-up accepted while re-armed supersedes the re-armed watch", async () => {
  const d = await rearmed();
  const follow = await d.service.register(intent, true);
  d.child.start(); // the follow-up's dispatch starts the turn
  follow.accept();
  d.child.finish("second answer");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  expect(d.delivery.prompts).toHaveLength(2);
});

test("a follow-up rejected while re-armed leaves the re-armed watch reporting", async () => {
  const d = await rearmed();
  const follow = await d.service.register(intent, true);
  await follow.reject();
  d.child.start();
  d.child.finish("second answer");
  await until(() => d.delivery.prompts.length === 2);
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
});

test("two finishes inside one acknowledgement window are both delivered, in order", async () => {
  const d = await daemon(await home(), new Child("running"));
  await firstFinish(d);
  d.child.start();
  d.child.finish("second answer");
  d.child.start();
  d.child.finish("third answer");
  d.delivery.ack(0);
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  d.delivery.ack(1);
  await until(() => d.delivery.prompts.length === 3);
  expect(d.delivery.prompts[2]).toContain("third answer");
});

test("hasPendingForCaller is false while awaiting a turn and true while holding an outcome", async () => {
  const d = await daemon(await home(), new Child("running"));
  await firstFinish(d);
  expect(d.service.hasPendingForCaller("parent")).toBe(true);
  d.delivery.ack(0);
  await until(() => !d.service.hasPendingForCaller("parent"));
  d.child.start();
  await until(() => d.service.hasPendingForCaller("parent"));
  d.child.finish("second answer");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.service.hasPendingForCaller("parent")).toBe(true);
  d.delivery.ack(1);
  await until(() => !d.service.hasPendingForCaller("parent"));
});

test("a deferred re-arm put that races accept leaves no stale record", async () => {
  const release = deferred<void>();
  const written = deferred<void>();
  let blocked = false;
  const d = await daemon(await home(), new Child("running"), (store) => ({
    ...store,
    async put(record) {
      if (!record.awaitingTurn) return store.put(record);
      blocked = true;
      await release.promise;
      await store.put(record);
      written.resolve();
    },
  }));
  await firstFinish(d);
  d.delivery.ack(0);
  await until(() => blocked);
  // The follow-up registers and is accepted while the re-arm write is still in flight.
  d.child.start();
  const registration = d.service.register(intent, true).then((follow) => {
    follow.accept();
    return follow;
  });
  // Serialized, the registration waits for the write; unserialized, it overtakes it here.
  await Promise.race([registration, pause(200)]);
  release.resolve();
  await registration;
  await written.promise;
  await expect.poll(async () => (await stored(d.directory)).length).toBe(1);
  expect((await stored(d.directory))[0]).not.toHaveProperty("awaitingTurn");
});

// The queue holds every terminal, so a repeat of the turn just acknowledged can still be queued
// when a later turn is already pending. Each terminal is judged by its own turn boundary: the
// repeat sends nothing, the later turn's finish is delivered once.
test("a repeated completion queued behind the acknowledged finish sends nothing when a later turn is pending", async () => {
  const d = await daemon(await home(), new Child("running"));
  await firstFinish(d);
  d.child.emit({ type: "turn_completed", provider: "codex" }); // the repeated completion
  d.child.start();
  d.child.finish("second answer");
  d.delivery.ack(0);
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  await sentinel(d, 3);
});

test("a completion the initial wait supplied before its streamed counterpart is delivered once when a later turn is pending", async () => {
  const d = await daemon(await home(), new Child("running"));
  await d.service.register(intent);
  await until(() => d.child.handlers.size === 1 && d.child.waiting.length === 1);
  // The wait settles first; the streamed turn_completed for the same turn follows it.
  d.child.last = "first answer";
  d.child.status = "idle";
  for (const resolve of d.child.waiting.splice(0)) resolve(d.child.result());
  await until(() => d.delivery.prompts.length === 1);
  expect(d.delivery.prompts[0]).toContain("first answer");
  d.child.emit({ type: "turn_completed", provider: "codex" });
  d.child.start();
  d.child.finish("second answer");
  d.delivery.ack(0);
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  await sentinel(d, 3);
});

// A gate-open write that fails stays owed: a retry, or a graceful stop's last attempt, writes
// it, so the restart still reads the turn and sends the one `was closed`.
test.each([
  {
    variant: "retried, then a crash",
    retryDelayMs: 1,
    stop: async (d: Daemon) => {
      await storedOpen(d.directory);
    },
  },
  {
    variant: "a graceful stop before any retry",
    retryDelayMs: 60_000,
    stop: (d: Daemon) => d.service.close(),
  },
])(
  "a rejected gate-open write ($variant) still recovers a mid-turn close as one `was closed`",
  async ({ retryDelayMs, stop }) => {
    let rejections = 0;
    const directory = await home();
    const first = await daemon(
      directory,
      new Child("running"),
      (store) => ({
        ...store,
        async put(record) {
          // The first gate-open write (a record written without the field after a re-arm).
          if (
            !record.awaitingTurn &&
            rejections === 0 &&
            (await stored(directory))[0]?.awaitingTurn
          ) {
            rejections++;
            throw new Error("transient store failure");
          }
          return store.put(record);
        },
      }),
      retryDelayMs,
    );
    await firstFinish(first);
    first.delivery.ack(0);
    await storedAwaiting(directory);
    first.child.start();
    await until(() => rejections === 1);
    await stop(first);
    const second = await daemon(directory, new Child("closed", false));
    await until(() => second.delivery.prompts.length === 1);
    expect(second.delivery.prompts[0]).toContain("Agent child (Child) was closed.");
    second.delivery.ack(0);
    await storedAwaiting(directory);
    expect(second.delivery.prompts).toHaveLength(1);
  },
);

/** A root seat: an agent no other agent is the parent of. */
class Seat extends Child {
  constructor(
    public id: string,
    status: Status,
  ) {
    super(status);
  }
  override snapshot() {
    return { ...super.snapshot(), id: this.id, title: this.id, labels: {} };
  }
}

// Each root seat watches the other, as a send with notify on registers it. Neither child is the
// caller's, so each watch delivers its first terminal and is removed: later turns send nothing,
// and a fresh registration afterwards is the only source of the next notice.
test("two root seats watching each other each hear the other's finish once, however many turns follow", async () => {
  const directory = await home();
  // Each seat is mid-turn on the other's prompt when the watch is registered.
  const seats = { a: new Seat("a", "running"), b: new Seat("b", "running") };
  const delivery = new Delivery();
  const service = createFinishSubscriptions({
    store: createJsonFinishSubscriptionStore(directory),
    messages: () => delivery,
    open: (record, signal) =>
      openFinishObservation(
        { use: async (_server, action) => action(seats[record.childAgentId as "a" | "b"]) },
        record,
        signal,
      ),
    pendingWork: () => [],
    callerIsActive: async () => true,
    childArchived: async () => false,
    serverId: "origin",
    logger: createTestLogger(),
    retryDelayMs: 1,
  });
  services.push(service);
  await service.start();
  await service.register({ callerAgentId: "b", childAgentId: "a" });
  await service.register({ callerAgentId: "a", childAgentId: "b" });
  await until(() => seats.a.handlers.size === 1 && seats.b.handlers.size === 1);
  seats.a.finish("a answers b");
  await until(() => delivery.prompts.length === 1);
  expect(delivery.prompts[0]).toContain("Agent a (a) finished.");
  delivery.ack(0);
  seats.b.finish("b answers a");
  await until(() => delivery.prompts.length === 2);
  expect(delivery.prompts[1]).toContain("Agent b (b) finished.");
  delivery.ack(1);
  await expect.poll(async () => stored(directory)).toEqual([]);
  for (let turn = 0; turn < 3; turn++) {
    seats.a.start();
    seats.a.finish(`a turn ${turn}`);
    seats.b.start();
    seats.b.finish(`b turn ${turn}`);
  }
  seats.a.start();
  await service.register({ callerAgentId: "b", childAgentId: "a" });
  await until(() => seats.a.handlers.size === 1 && seats.a.waiting.length === 1);
  seats.a.finish("sentinel answer");
  await until(() => delivery.prompts.length === 3);
  expect(delivery.prompts[2]).toContain("sentinel answer");
  delivery.ack(2);
  await expect.poll(async () => stored(directory)).toEqual([]);
  expect(delivery.prompts).toHaveLength(3);
});

// A cancel that lands while the watch's notice waits for the caller's dispatch leaves that notice
// enqueued, writes no re-arm when it is acknowledged, and the child's later turns send nothing.
test("a cancel while a notice awaits acknowledgement re-arms nothing and later finishes send nothing", async () => {
  const d = await daemon(await home(), new Child("running"));
  await firstFinish(d);
  await d.service.cancel(intent);
  expect(await stored(d.directory)).toEqual([]);
  // The cancelled watch stops observing the child.
  await until(() => d.child.handlers.size === 0);
  d.delivery.ack(0);
  d.child.start();
  d.child.finish("after the cancel");
  // A fresh watch on the next turn is the only source of the next notice.
  d.child.start();
  await d.service.register(intent);
  await until(() => d.child.handlers.size === 1 && d.child.waiting.length === 1);
  d.child.finish("sentinel answer");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("sentinel answer");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  expect(d.delivery.prompts).toHaveLength(2);
});

test("a cancel while a re-arm write is in flight leaves no record", async () => {
  const release = deferred<void>();
  const written = deferred<void>();
  let blocked = false;
  const d = await daemon(await home(), new Child("running"), (store) => ({
    ...store,
    async put(record) {
      if (!record.awaitingTurn) return store.put(record);
      blocked = true;
      await release.promise;
      await store.put(record);
      written.resolve();
    },
  }));
  await firstFinish(d);
  d.delivery.ack(0);
  await until(() => blocked);
  const cancel = d.service.cancel(intent);
  // Serialized, the cancel waits for the write and removes what it wrote.
  await Promise.race([cancel, pause(200)]);
  release.resolve();
  await cancel;
  await written.promise;
  expect(await stored(d.directory)).toEqual([]);
});

// A notify-off send's cancel keeps a registration still pending dispatch, one-shot. The record
// carries that, so a restart before the dispatch restores it one-shot too.
test("a pending registration a cancel kept reports its turn once across a restart, and re-arms nothing", async () => {
  const first = await daemon(await home(), new Child("idle"));
  await first.service.register({ ...intent, messageId: "queued" }, true);
  await first.service.cancel(intent);
  await first.service.close();
  const dispatch = deferred<void>();
  queuedDispatches.set("queued", dispatch.promise);
  const second = await daemon(first.directory, new Child("idle", false));
  second.child.start();
  dispatch.resolve();
  await until(() => second.child.handlers.size === 1 && second.child.waiting.length === 1);
  second.child.finish("queued answer");
  await until(() => second.delivery.prompts.length === 1);
  expect(second.delivery.prompts[0]).toContain("queued answer");
  second.delivery.ack(0);
  await expect.poll(async () => stored(first.directory)).toEqual([]);
  await until(() => second.child.handlers.size === 0);
  second.child.start();
  second.child.finish("after the one report");
  await pause(50);
  expect(second.delivery.prompts).toHaveLength(1);
});

/** A child on another host whose labels are `labels` and nothing else. */
class Labelled extends Child {
  constructor(public labels: Record<string, string>) {
    super("running");
  }
  override snapshot() {
    return { ...super.snapshot(), labels: this.labels };
  }
}

// A watch on a child on another host re-arms when the child's creator mark names the caller on
// the watch's own host, and is one-shot when the mark names the caller's id on the child's host:
// with no server label, the mark means the child's host.
test.each([
  { mark: "the caller on this host", server: { "airoom.creator-server-id": "origin" }, heard: 2 },
  { mark: "the caller's id on the child's host", server: {}, heard: 1 },
])(
  "a remote child whose creator mark names $mark: $heard notices over two turns",
  async ({ server, heard }) => {
    const child = new Labelled({ "airoom.creator-agent-id": "parent", ...server });
    const d = await daemon(await home(), child);
    await d.service.register({ ...intent, serverId: "remote" });
    await until(() => child.handlers.size === 1 && child.waiting.length === 1);
    child.finish("first answer");
    await until(() => d.delivery.prompts.length === 1);
    d.delivery.ack(0);
    await expect.poll(async () => (await stored(d.directory)).length).toBe(heard - 1);
    child.start();
    child.finish("second answer");
    if (heard === 2) {
      await until(() => d.delivery.prompts.length === 2);
      expect(d.delivery.prompts[1]).toContain("second answer");
      d.delivery.ack(1);
    }
    // A fresh watch on a further turn is the last notice either way.
    child.start();
    await d.service.register({ ...intent, serverId: "remote" });
    await until(() => child.waiting.length > 0);
    child.finish("sentinel answer");
    await until(() => d.delivery.prompts.length === heard + 1);
    expect(d.delivery.prompts[heard]).toContain("sentinel answer");
  },
);

// Rule 2 of the v0.18 adaptation: upstream's follow ends on a `was closed`; a close of a followed
// child the caller owns, not archived, is delivered and re-arms without `followingSince`.
test("a close of a followed child that is not archived is delivered and re-arms", async () => {
  const d = await daemon(await home(), new Child("running"));
  await d.service.register(intent);
  await until(() => d.child.handlers.size === 1);
  d.state.work = ["background work"];
  d.child.finish("interim answer");
  await until(() => d.delivery.prompts.length === 1);
  expect(d.delivery.prompts[0]).toContain("It still has background work that will wake it.");
  d.delivery.ack(0);
  await expect
    .poll(async () => stored(d.directory))
    .toEqual([expect.objectContaining({ ...intent, followingSince: expect.any(String) })]);
  d.child.become("closed");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("Agent child (Child) was closed.");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  expect((await stored(d.directory))[0]).not.toHaveProperty("followingSince");
  d.state.work = [];
  await sentinel(d, 3);
});

/** Registers `watch` on a running child that ends its turn with background work pending. */
async function followed(d: Daemon, watch: { callerAgentId: string; childAgentId: string }) {
  await d.service.register(watch);
  await until(() => d.child.handlers.size === 1);
  d.state.work = ["background work"];
  d.child.finish("interim answer");
  await until(() => d.delivery.prompts.length === 1);
  expect(d.delivery.prompts[0]).toContain("It still has background work that will wake it.");
  d.delivery.ack(0);
}

// The read the follow limit won over stays the watch's next read, so a finish that lands while
// the limit notice awaits acknowledgement is the re-armed watch's first outcome.
test("a finish while the follow-limit notice awaits acknowledgement is delivered once, after it", async () => {
  const d = await daemon(await home(), new Child("running"), undefined, 1, 50);
  await followed(d, intent);
  d.state.work = ["turn"];
  d.child.start();
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("Paseo stopped following it");
  d.state.work = [];
  d.child.finish("second answer");
  await pause(100);
  expect(d.delivery.prompts).toHaveLength(2);
  d.delivery.ack(1);
  await until(() => d.delivery.prompts.length === 3);
  expect(d.delivery.prompts[2]).toContain("Agent child (Child) finished.");
  expect(d.delivery.prompts[2]).toContain("second answer");
  // Until that finish is acknowledged the record stays open, so a restart still reads it.
  await storedOpen(d.directory);
  d.delivery.ack(2);
  await storedAwaiting(d.directory);
  await sentinel(d, 4);
});

// A watch recovered while following holds no terminal of the child, so at the follow limit its
// ownership is read from the child's state as the observation sees it.
test.each([
  { relation: "owns", callerAgentId: "parent", rearms: true },
  { relation: "does not own", callerAgentId: "peer", rearms: false },
])(
  "a watch recovered while following a running child its caller $relation, at the follow limit",
  async ({ callerAgentId, rearms }) => {
    const directory = await home();
    const record = {
      id: "recovered",
      callerAgentId,
      childAgentId: "child",
      followingSince: "2026-01-01T00:00:00.000Z",
    };
    await writeFile(join(directory, "finish-subscriptions.json"), JSON.stringify([record]));
    const d = await daemon(directory, new Child("running"), undefined, 1, 50);
    await until(() => d.delivery.prompts.length === 1);
    expect(d.delivery.prompts[0]).toContain("Paseo stopped following it");
    d.delivery.ack(0);
    // The child is mid-turn, so the re-armed record is stored with its gate open.
    await expect
      .poll(async () => stored(directory))
      .toEqual(rearms ? [{ id: expect.any(String), callerAgentId, childAgentId: "child" }] : []);
    d.child.finish("resumed answer");
    if (rearms) {
      await until(() => d.delivery.prompts.length === 2);
      expect(d.delivery.prompts[1]).toContain("finished.");
      expect(d.delivery.prompts[1]).toContain("resumed answer");
    } else {
      await pause(200);
      expect(d.delivery.prompts).toHaveLength(1);
    }
  },
);

// Rule 5: a work change of an idle child, published inside an observed turn before the turn's own
// completion, takes no turn stamp, so the turn's finish still follows an observed turn.
test("a work change inside a turn after a re-arm leaves that turn's finish delivered", async () => {
  const d = await rearmed();
  d.child.start();
  d.child.status = "idle";
  d.child.emit({ type: "background_work", provider: "codex", items: [] });
  d.child.finish("second answer");
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("second answer");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  await sentinel(d, 3);
});

/** An agent on this host with its own id and labels. */
class Agent extends Child {
  constructor(
    public id: string,
    status: Status,
    public labels: Record<string, string> = {},
  ) {
    super(status);
  }
  override snapshot() {
    return { ...super.snapshot(), id: this.id, title: this.id, labels: this.labels };
  }
}

// Rule 6: a re-armed watch waiting on an idle Worker is no delegation of its Lead, so the Lead's
// own turn end reads `finished` to the Lead's caller, not "still working: agents it is waiting on".
test("a Lead whose only watch waits on an idle Worker settles as finished", async () => {
  const directory = await home();
  const agents = {
    lead: new Agent("lead", "running"),
    worker: new Agent("worker", "running", { "paseo.parent-agent-id": "lead" }),
  };
  const delivery = new Delivery();
  const service = createFinishSubscriptions({
    store: createJsonFinishSubscriptionStore(directory),
    messages: () => delivery,
    open: (record, signal) =>
      openFinishObservation(
        { use: async (_server, action) => action(agents[record.childAgentId as "lead"]) },
        record,
        signal,
      ),
    pendingWork: () => [],
    callerIsActive: async () => true,
    childArchived: async () => false,
    serverId: "origin",
    logger: createTestLogger(),
    retryDelayMs: 1,
  });
  services.push(service);
  await service.start();
  await service.register({ callerAgentId: "lead", childAgentId: "worker" });
  await until(() => agents.worker.handlers.size === 1);
  agents.worker.finish("worker answer");
  await until(() => delivery.prompts.length === 1);
  delivery.ack(0);
  await expect
    .poll(async () => stored(directory))
    .toEqual([
      expect.objectContaining({
        callerAgentId: "lead",
        childAgentId: "worker",
        awaitingTurn: true,
      }),
    ]);
  await until(() => !service.hasPendingForCaller("lead"));
  await service.register({ callerAgentId: "supervisor", childAgentId: "lead" });
  await until(() => agents.lead.handlers.size === 1);
  agents.lead.finish("lead answer");
  await until(() => delivery.prompts.length === 2);
  expect(delivery.prompts[1]).toContain("Agent lead (lead) finished.");
  expect(delivery.prompts[1]).toContain("lead answer");
});

// The re-arm decides the record's gate before its write; a turn the kept read takes while that
// write is in flight is consumed by then, and still opens the stored gate after it.
test("a finish the kept read takes during the re-arm write is delivered once across a restart before its acknowledgement", async () => {
  const release = deferred<void>();
  let held = false;
  const directory = await home();
  const first = await daemon(
    directory,
    new Child("running"),
    (store) => ({
      ...store,
      async put(record) {
        // The re-arm after the follow-limit notice, the first record written waiting.
        if (record.awaitingTurn && !held) {
          held = true;
          await release.promise;
        }
        return store.put(record);
      },
    }),
    1,
    50,
  );
  await followed(first, intent);
  await until(() => first.delivery.prompts.length === 2);
  expect(first.delivery.prompts[1]).toContain("Paseo stopped following it");
  first.delivery.ack(1);
  await until(() => held);
  first.state.work = [];
  first.child.start();
  first.child.finish("second answer");
  // The kept read takes the finish while the write is held.
  await pause(50);
  release.resolve();
  await until(() => first.delivery.prompts.length === 3);
  expect(first.delivery.prompts[2]).toContain("second answer");
  await storedOpen(directory);
  // The crash, before that finish is acknowledged. Recovery reads the stored idle child.
  const second = await daemon(directory, new Child("idle", false, "second answer"));
  await until(() => second.delivery.prompts.length === 1);
  expect(second.delivery.prompts[0]).toContain("Agent child (Child) finished.");
  expect(second.delivery.prompts[0]).toContain("second answer");
  second.delivery.ack(0);
  await storedAwaiting(directory);
  await sentinel(second, 2);
  await pause(100);
  expect(second.delivery.prompts).toHaveLength(2);
});

// A detach clears the parent label in an idle state update, which the local observer does not
// publish; at the follow limit the watch reads the child as it stands.
test.each([
  { child: "an unmarked child", kept: {}, rearms: false },
  {
    child: "a child whose creator mark names the caller",
    kept: { "airoom.creator-agent-id": "parent" },
    rearms: true,
  },
])(
  "$child detached while idle before the follow limit: the limit notice and the watch follow the caller's ownership as it stands",
  async ({ kept, rearms }) => {
    const d = await daemon(await home(), new Child("running"), undefined, 1, 50);
    d.child.labels = { "paseo.parent-agent-id": "parent", ...kept };
    await d.service.register(intent);
    await until(() => d.child.handlers.size === 1);
    d.state.work = ["background work"];
    d.child.finish("interim answer");
    d.child.labels = { ...kept };
    await until(() => d.delivery.prompts.length === 1);
    expect(d.delivery.prompts[0]).toContain("It still has background work that will wake it.");
    d.delivery.ack(0);
    await until(() => d.delivery.prompts.length === 2);
    expect(d.delivery.prompts[1]).toContain(
      rearms ? "You will be notified when it finishes a later turn" : "get_agent_status",
    );
    d.delivery.ack(1);
    await expect
      .poll(async () => stored(d.directory))
      .toEqual(rearms ? [expect.objectContaining({ ...intent, awaitingTurn: true })] : []);
    d.state.work = [];
    d.child.start();
    d.child.finish("after the detach");
    if (rearms) {
      await until(() => d.delivery.prompts.length === 3);
      expect(d.delivery.prompts[2]).toContain("after the detach");
    } else {
      await pause(200);
      expect(d.delivery.prompts).toHaveLength(2);
    }
  },
);

// A terminal carries the labels of its own moment. A child made the caller's own while idle, after
// that terminal and before its decision, is the caller's when the decision is made.
test("a finish of a child reparented to the caller while idle, before the finish is decided, re-arms", async () => {
  const child = new Child("running");
  child.labels = {};
  const d = await daemon(await home(), child);
  await d.service.register(intent);
  await until(() => child.handlers.size === 1);
  child.finish("first answer");
  child.labels = { "paseo.parent-agent-id": "parent" };
  await until(() => d.delivery.prompts.length === 1);
  d.delivery.ack(0);
  await storedAwaiting(d.directory);
  await sentinel(d, 2);
});

// Ownership is read again when the caller has taken the notice: a detach while the notice waited
// ends the watch, and the child's later finishes reach the former parent no more.
test("an unmarked child detached while its finish notice awaits acknowledgement ends the watch", async () => {
  const d = await daemon(await home(), new Child("running"));
  await firstFinish(d);
  d.child.labels = {};
  d.delivery.ack(0);
  await expect.poll(async () => stored(d.directory)).toEqual([]);
  d.child.start();
  d.child.finish("after the detach");
  await pause(200);
  expect(d.delivery.prompts).toHaveLength(1);
});

// An observation that fails is closed and opened again. A turn it still observes while it closes
// is a turn the watch saw, so the finish the reopened observation reads for it is delivered.
test("a turn observed while a failed observation closes opens the gate of the one opened after it", async () => {
  const d = await rearmed();
  const hold = deferred<void>();
  d.child.releasing = hold.promise;
  d.child.failObservation!(new Error("observer failed"));
  // The failed read closes the observation, whose release is held with its handler still live.
  await pause(50);
  d.child.start();
  d.child.finish("during the close");
  d.child.releasing = undefined;
  hold.resolve();
  await until(() => d.delivery.prompts.length === 2);
  expect(d.delivery.prompts[1]).toContain("Agent child (Child) finished.");
  expect(d.delivery.prompts[1]).toContain("during the close");
  d.delivery.ack(1);
  await storedAwaiting(d.directory);
  await sentinel(d, 3);
});
