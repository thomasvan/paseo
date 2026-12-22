// AIROOM-PATCH coverage (plugin-provider-extends)
import pino from "pino";
import { Writable } from "node:stream";
import { tmpdir } from "node:os";
import { describe, expect, test } from "vitest";
import type {
  ProviderConnection,
  ProviderEvent,
  ProviderLaunch,
  ProviderRegistration,
} from "@getpaseo/plugin/server/provider";
import type { ProviderOverride } from "./provider-launch-config.js";

import { createTestLogger } from "../../test-utils/test-logger.js";
import type { AgentStreamEvent } from "./agent-sdk-types.js";
import { ProviderSnapshotManager } from "./provider-snapshot-manager.js";

const BUILTINS_OFF: Record<string, ProviderOverride> = Object.fromEntries(
  ["claude", "codex", "copilot", "opencode", "pi", "omp"].map((provider) => [
    provider,
    { enabled: false },
  ]),
);

const DERIVATIVES: Record<string, ProviderOverride> = {
  "plug-a": {
    extends: "fake-plugin",
    label: "Plug A",
    command: [process.execPath, "role-a"],
    env: { ROOM_ROLE: "a" },
  },
  "plug-b": {
    extends: "fake-plugin",
    label: "Plug B",
    command: [process.execPath, "role-b"],
    env: { ROOM_ROLE: "b" },
  },
};

interface FakePlugin {
  registration: ProviderRegistration;
  launches: ProviderLaunch[];
  closed: () => number;
  /** Ends the held turn; the plugin, not the core, decides when a turn completes. */
  completeTurn: () => void;
}

/** A plugin whose connections answer the catalog and open sessions, tagged with `tag`. */
function fakePlugin(tag: string, id = "fake-plugin"): FakePlugin {
  const launches: ProviderLaunch[] = [];
  let closed = 0;
  let completeTurn = () => {};
  const registration: ProviderRegistration = {
    id,
    label: `Fake ${tag}`,
    command: [process.execPath, "base-launcher"],
    getCatalogCacheKey: async () => tag,
    async connect(request) {
      if (request.launch) launches.push(request.launch);
      let listener: ((event: ProviderEvent) => void) | undefined;
      const emit = (event: ProviderEvent) => listener?.(event);
      const connection: ProviderConnection = {
        version: 1,
        capabilities: ["prompt.message", "session.persistence"],
        async send(input) {
          if (input.type === "catalog") {
            emit({
              type: "catalog",
              requestId: input.requestId,
              catalog: { models: [{ id: `${tag}-model`, label: tag }], modes: [] },
            });
            return;
          }
          if (input.type === "session.open") {
            emit({
              type: "session.opened",
              requestId: input.requestId,
              sessionId: input.sessionId,
              capabilities: ["prompt.message", "session.persistence"],
              restoration: "core",
              persistence: { version: 1, data: { conversation: `${tag}-conversation` } },
              cwd: input.config.cwd,
            });
            emit({ type: "session.ready", requestId: input.requestId, sessionId: input.sessionId });
            return;
          }
          if (input.type === "session.prompt") {
            const { sessionId } = input;
            emit({
              type: "session.prompt_result",
              sessionId,
              clientMessageId: input.prompt.clientMessageId,
              result: { type: "turn", turnId: "held-turn" },
            });
            emit({ type: "session.turn", sessionId, turnId: "held-turn", state: "started" });
            completeTurn = () =>
              emit({ type: "session.turn", sessionId, turnId: "held-turn", state: "completed" });
            return;
          }
          if (input.type === "session.close") {
            emit({ type: "session.closed", sessionId: input.sessionId });
          }
          if ("requestId" in input) emit({ type: "request.completed", requestId: input.requestId });
        },
        onEvent(next) {
          listener = next;
          return () => {
            listener = undefined;
          };
        },
        async close() {
          closed += 1;
        },
      };
      return connection;
    },
  };
  return { registration, launches, closed: () => closed, completeTurn: () => completeTurn() };
}

function findEvent(events: readonly AgentStreamEvent[], type: AgentStreamEvent["type"]) {
  return events.find((event) => event.type === type);
}

function warnings() {
  const lines: Array<Record<string, unknown>> = [];
  const logger = pino(
    { level: "warn" },
    new Writable({
      write(chunk, _encoding, done) {
        lines.push(JSON.parse(String(chunk)));
        done();
      },
    }),
  );
  const missingBase = () =>
    lines.filter((line) => line.msg === "Provider extends no registered provider");
  return { logger, missingBase };
}

function manager(overrides: Record<string, ProviderOverride>, logger = createTestLogger()) {
  return new ProviderSnapshotManager({
    logger,
    providerOverrides: { ...BUILTINS_OFF, ...overrides },
  });
}

describe("a custom provider extending a plugin provider", () => {
  test("waits for registration, then each derivative launches the plugin with its own settings and keeps its own id", async () => {
    const plugin = fakePlugin("first");
    const subject = manager(DERIVATIVES);
    try {
      expect(subject.hasProvider("plug-a")).toBe(false);
      subject.replacePluginProviders([plugin.registration]);
      subject.settlePluginProviders();
      expect(subject.hasProvider("plug-a")).toBe(true);
      expect(subject.hasProvider("plug-b")).toBe(true);

      const state = subject.getAgentManagerProviderState();
      expect(state.providerDefinitions["plug-a"]?.derivedFromProviderId).toBe("fake-plugin");
      expect(state.clients["plug-a"]).not.toBe(state.clients["fake-plugin"]);
      expect(state.clients["plug-a"]).not.toBe(state.clients["plug-b"]);

      const entries = await subject.listProviders({ cwd: tmpdir(), wait: true });
      const derived = entries.find((entry) => entry.provider === "plug-a");
      expect(derived?.label).toBe("Plug A");
      expect(derived?.models?.map((model) => model.id)).toEqual(["first-model"]);

      const session = await state.clients["plug-a"]!.createSession({
        provider: "plug-a",
        cwd: tmpdir(),
      });
      const persistence = session.describePersistence();
      expect(session.provider).toBe("plug-a");
      expect(persistence?.provider).toBe("plug-a");
      const resumed = await state.clients["plug-a"]!.resumeSession(persistence!, {
        cwd: tmpdir(),
      });
      expect(resumed.provider).toBe("plug-a");
      expect(resumed.describePersistence()?.provider).toBe("plug-a");
      await resumed.close();
      await session.close();

      const roles = plugin.launches.map((launch) => [launch.args.at(-1), launch.env?.ROOM_ROLE]);
      expect(roles).toContainEqual(["role-a", "a"]);
      expect(roles).toContainEqual(["role-b", "b"]);
    } finally {
      await subject.shutdown();
      subject.destroy();
    }
  });

  test("a plugin that requires configuration serves a derivative as its base without being listed itself", async () => {
    const plugin = fakePlugin("configured");
    const { logger, missingBase } = warnings();
    const subject = manager({ "plug-a": DERIVATIVES["plug-a"]! }, logger);
    try {
      subject.replacePluginProviders([{ ...plugin.registration, requiresConfiguration: true }]);
      subject.settlePluginProviders();
      expect(subject.hasProvider("fake-plugin")).toBe(false);
      expect(subject.hasProvider("plug-a")).toBe(true);
      expect(missingBase()).toEqual([]);

      const client = subject.getAgentManagerProviderState().clients["plug-a"]!;
      const session = await client.createSession({ provider: "plug-a", cwd: tmpdir() });
      expect(session.provider).toBe("plug-a");
      await session.close();
      expect(plugin.launches.map((launch) => launch.args.at(-1))).toContain("role-a");
    } finally {
      await subject.shutdown();
      subject.destroy();
    }
  });

  test("a derivative's turn ends when the plugin ends it, as a deferred plugin turn requires", async () => {
    const plugin = fakePlugin("first");
    const subject = manager(DERIVATIVES);
    try {
      subject.replacePluginProviders([plugin.registration]);
      subject.settlePluginProviders();
      const client = subject.getAgentManagerProviderState().clients["plug-a"]!;
      const session = await client.createSession({ provider: "plug-a", cwd: tmpdir() });
      const events: AgentStreamEvent[] = [];
      session.subscribe((event) => events.push(event));
      await session.startTurn("work", { clientMessageId: "held" });
      await expect.poll(() => findEvent(events, "turn_started"), { timeout: 3_000 }).toBeTruthy();
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(findEvent(events, "turn_completed")).toBeUndefined();
      plugin.completeTurn();
      await expect
        .poll(() => findEvent(events, "turn_completed"), { timeout: 3_000 })
        .toMatchObject({ provider: "plug-a" });
      await session.close();
    } finally {
      await subject.shutdown();
      subject.destroy();
    }
  });

  test("a replaced registration under unchanged config retires the derivatives and serves them from the new one", async () => {
    const first = fakePlugin("first");
    const second = fakePlugin("second");
    const other = fakePlugin("other", "other-plugin");
    const subject = manager(DERIVATIVES);
    try {
      subject.replacePluginProviders([first.registration, other.registration]);
      subject.settlePluginProviders();
      const before = subject.getAgentManagerProviderState().clients;

      const state = subject.replacePluginProviders([second.registration, other.registration]);
      expect(state.retiredProviders.toSorted()).toEqual(["fake-plugin", "plug-a", "plug-b"]);
      expect(state.clients["plug-a"]).not.toBe(before["plug-a"]);
      expect(state.clients["other-plugin"]).toBe(before["other-plugin"]);

      const entries = await subject.listProviders({ cwd: tmpdir(), wait: true });
      expect(
        entries.find((entry) => entry.provider === "plug-a")?.models?.map((model) => model.id),
      ).toEqual(["second-model"]);
      expect(second.launches.map((launch) => launch.args.at(-1))).toContain("role-a");
    } finally {
      await subject.shutdown();
      subject.destroy();
    }
  });

  test("a candidate the registry rejects retires nothing and the installed registration keeps serving", async () => {
    const first = fakePlugin("first");
    const second = fakePlugin("second");
    const late = fakePlugin("late", "late-plugin");
    // The registry refuses a custom provider without a label once its base registers, so
    // the candidate carrying `late-plugin` fails after it was staged.
    const subject = manager({
      ...DERIVATIVES,
      unlabelled: { extends: "late-plugin" } as ProviderOverride,
    });
    try {
      subject.replacePluginProviders([first.registration]);
      subject.settlePluginProviders();
      const before = subject.getAgentManagerProviderState().clients;
      const session = await before["plug-a"]!.createSession({ provider: "plug-a", cwd: tmpdir() });

      expect(() =>
        subject.replacePluginProviders([second.registration, late.registration]),
      ).toThrow("Custom provider 'unlabelled' requires a label");
      // Retirement shuts runtimes down asynchronously; give a wrongly retired one time to close.
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(subject.getAgentManagerProviderState().clients).toEqual(before);
      expect(first.closed()).toBe(0);
      await expect(session.startTurn("still served", { clientMessageId: "kept" })).resolves.toEqual(
        { turnId: "held-turn" },
      );
      await session.close();
    } finally {
      await subject.shutdown();
      subject.destroy();
    }
  });

  test("a missing, removed or returning base warns once per unresolved pair, after settlement only", () => {
    const { logger, missingBase } = warnings();
    const plugin = fakePlugin("first");
    const subject = manager({ "plug-a": DERIVATIVES["plug-a"]! }, logger);
    try {
      subject.replacePluginProviders([]);
      expect(missingBase()).toEqual([]);

      subject.settlePluginProviders();
      expect(missingBase()).toEqual([
        expect.objectContaining({ provider: "plug-a", base: "fake-plugin" }),
      ]);
      subject.replacePluginProviders([]);
      expect(missingBase()).toHaveLength(1);

      subject.replacePluginProviders([plugin.registration]);
      expect(subject.hasProvider("plug-a")).toBe(true);
      expect(missingBase()).toHaveLength(1);

      subject.replacePluginProviders([]);
      expect(subject.hasProvider("plug-a")).toBe(false);
      expect(missingBase()).toHaveLength(2);
    } finally {
      subject.destroy();
    }
  });

  test.each([
    ["self-reference", { "plug-a": { extends: "plug-a", label: "A" } }],
    [
      "a chain, base first",
      {
        "plug-b": { extends: "claude", label: "B" },
        "plug-a": { extends: "plug-b", label: "A" },
      },
    ],
    [
      "a chain, derivative first",
      {
        "plug-a": { extends: "plug-b", label: "A" },
        "plug-b": { extends: "claude", label: "B" },
      },
    ],
  ] as const)("refuses %s whatever the config order", (_case, overrides) => {
    expect(() => manager(overrides as Record<string, ProviderOverride>)).toThrow(
      "Custom provider 'plug-a' must extend a direct registered provider",
    );
  });

  test("usage discovery reports a derivative under the plugin id with the derivative's own launch", async () => {
    const plugin = fakePlugin("first");
    const subject = manager({ "plug-a": DERIVATIVES["plug-a"]! });
    try {
      subject.replacePluginProviders([plugin.registration]);
      subject.settlePluginProviders();
      const usage = (await subject.listProviderEnvironments()).filter(
        (entry) => entry.label === "Plug A",
      );
      expect(usage).toHaveLength(1);
      expect(usage[0]!.provider).toBe("fake-plugin");
      expect(usage[0]!.launch).toEqual({ command: process.execPath, args: ["role-a"] });
      expect(usage[0]!.env.ROOM_ROLE).toBe("a");
    } finally {
      subject.destroy();
    }
  });
});
