// Fork guard: durable subscription registration precedes the first prompt.
import { beforeEach, expect, test, vi } from "vitest";

import { createTestLogger } from "../../../test-utils/test-logger.js";
import { createAgentCommand } from "./create.js";
import type { ManagedAgent } from "../agent-manager.js";
import {
  createAgentSubscriptions,
  createMemoryAgentSubscriptionStore,
} from "../agent-subscriptions/index.js";

const mocks = vi.hoisted(() => ({
  steps: [] as string[],
  initialPromptError: null as Error | null,
}));

vi.mock("../agent-prompt.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../agent-prompt.js")>();
  return {
    ...actual,
    startCreatedAgentInitialPrompt: async (params: { snapshot: ManagedAgent }) => {
      mocks.steps.push("dispatch");
      if (mocks.initialPromptError) throw mocks.initialPromptError;
      return params.snapshot;
    },
  };
});

beforeEach(() => {
  mocks.steps.length = 0;
  mocks.initialPromptError = null;
});

function agent(id: string): ManagedAgent {
  return {
    id,
    provider: "claude",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as unknown as ManagedAgent;
}

function recordingAgentSubscriptions() {
  const subscriptions = createAgentSubscriptions({
    store: createMemoryAgentSubscriptionStore(),
    messages: () => ({
      onEnqueued: () => () => undefined,
      onChange: () => () => undefined,
      enqueue: async () => {
        throw new Error("No delivery before start");
      },
    }),
    callerIsActive: async () => true,
    serverId: "test-server",
    logger: createTestLogger(),
    open: async () => {
      throw new Error("No observation before start");
    },
    hasLocalRootWork: () => false,
    wasTurnTriggeredOnlyByNotificationFrom: () => false,
    getLocalTargetInfo: async () => null,
  });
  const subscribe = subscriptions.subscribe.bind(subscriptions);
  subscriptions.subscribe = async (input) => {
    expect(input).toMatchObject({
      subscriberAgentId: "caller-agent",
      targetAgentId: "child-agent",
      boundToParent: false,
      initiallyActive: true,
      awaitingInitialRun: true,
    });
    const result = await subscribe(input);
    mocks.steps.push("subscribe");
    return result;
  };
  const unsubscribe = subscriptions.unsubscribe.bind(subscriptions);
  subscriptions.unsubscribe = async (input) => {
    mocks.steps.push("unsubscribe");
    return unsubscribe(input);
  };
  return subscriptions;
}

async function createChild(options: { detached: boolean }): Promise<void> {
  const caller = agent("caller-agent");
  const child = agent("child-agent");

  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentSubscriptions: recordingAgentSubscriptions(),
    agentManager: {
      createAgent: vi.fn(async () => child),
      getAgent: vi.fn((agentId: string) => (agentId === "caller-agent" ? caller : child)),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: {
      resolveCreateConfig: vi.fn(async () => ({})),
    } as unknown as Parameters<typeof createAgentCommand>[0]["providerSnapshotManager"],
  };

  await createAgentCommand(dependencies, {
    kind: "mcp",
    provider: "claude",
    cwd: "/tmp/paseo-create-test",
    workspaceId: "ws-test",
    title: "child",
    initialPrompt: "go",
    background: true,
    subscribe: true,
    callerAgentId: "caller-agent",
    detached: options.detached,
    promptFailure: "throw",
  });
}

test("a detached child's subscription is registered before its first prompt and removed when that prompt fails", async () => {
  mocks.initialPromptError = new Error("provider refused the first prompt");

  await expect(createChild({ detached: true })).rejects.toThrow(
    "provider refused the first prompt",
  );

  expect(mocks.steps).toEqual(["subscribe", "dispatch", "unsubscribe"]);
});

test("a detached child's subscription is registered before its first prompt is dispatched", async () => {
  await createChild({ detached: true });

  expect(mocks.steps).toEqual(["subscribe", "dispatch"]);
});
