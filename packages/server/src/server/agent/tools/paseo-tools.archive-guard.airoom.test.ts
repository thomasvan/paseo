// AIROOM-PATCH coverage (archive-guard)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createTestProjectConfigStore } from "../../../test-utils/project-config-store.js";
import { createTempDir } from "../../../test-utils/temp-dir.js";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { createTestPaseoDaemon } from "../../test-utils/paseo-daemon.js";
import { DaemonClient } from "../../test-utils/daemon-client.js";
import { ownerRequest } from "../../test-utils/owner-request.js";
import { createTestAgentClients } from "../../test-utils/fake-agent-client.js";
import { AgentManager } from "../agent-manager.js";
import { sendPreparedPromptToAgent } from "../agent-prompt.js";
import type {
  AgentClient,
  AgentPermissionRequest,
  AgentPersistenceHandle,
  AgentSession,
  AgentStreamEvent,
} from "../agent-sdk-types.js";
import type { StoredAgentRecord } from "../agent-storage.js";
import { TestAgentStorage as AgentStorage } from "../../test-utils/agent-storage.js";
import type { AgentMessageDelivery } from "../agent-messages/index.js";
import { PARENT_AGENT_ID_LABEL } from "@getpaseo/protocol/agent-labels";
import type { ProviderSnapshotManager } from "../provider-snapshot-manager.js";
import { FakeRewindSession, REWIND_TEST_CAPABILITIES } from "../rewind/test-rewind-session.js";
import { createPaseoToolCatalog, type PaseoToolHostDependencies } from "./paseo-tools.js";

const logger = createTestLogger();

/** A provider session whose permissions, background work and subagents a row sets. */
class GuardSession extends FakeRewindSession {
  private readonly listeners = new Set<(event: AgentStreamEvent) => void>();
  private readonly permissions = new Map<string, AgentPermissionRequest>();
  private closeGate: Promise<void> | null = null;
  failClose = false;
  pendingWakeup = false;
  closeStarted = Promise.withResolvers<void>();
  turnsStarted = 0;

  constructor() {
    super();
    this.persistedSessionId = `guard-${Math.random().toString(36).slice(2)}`;
    this.holdTurns = false;
    this.history = [];
  }

  override subscribe(callback: (event: AgentStreamEvent) => void): () => void {
    this.listeners.add(callback);
    const off = super.subscribe(callback);
    return () => {
      this.listeners.delete(callback);
      off();
    };
  }

  override startTurn(...args: Parameters<FakeRewindSession["startTurn"]>) {
    this.turnsStarted += 1;
    return super.startTurn(...args);
  }

  push(event: AgentStreamEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  requestPermission(id: string): void {
    const request: AgentPermissionRequest = { id, name: "Bash", kind: "tool", input: {} };
    this.permissions.set(id, request);
    this.push({ type: "permission_requested", provider: this.provider, request });
  }

  hasPendingWakeup(): boolean {
    return this.pendingWakeup;
  }

  override getPendingPermissions(): AgentPermissionRequest[] {
    return [...this.permissions.values()];
  }

  holdClose(): () => void {
    const release = Promise.withResolvers<void>();
    this.closeGate = release.promise;
    return release.resolve;
  }

  override async close(): Promise<void> {
    this.closeStarted.resolve();
    await this.closeGate;
    if (this.failClose) throw new Error("session would not close");
  }
}

class GuardClient implements AgentClient {
  readonly provider = "claude";
  readonly capabilities = REWIND_TEST_CAPABILITIES;
  readonly sessions = new Map<string, GuardSession>();
  last: GuardSession | null = null;

  async createSession(): Promise<AgentSession> {
    const session = new GuardSession();
    this.sessions.set(session.persistedSessionId, session);
    this.last = session;
    return session;
  }

  async resumeSession(handle: AgentPersistenceHandle): Promise<AgentSession> {
    return this.sessions.get(handle.sessionId) ?? (await this.createSession());
  }

  async fetchCatalog() {
    return { models: [], modes: [] };
  }

  async isAvailable() {
    return true;
  }
}

/** Real storage whose reads and writes a row can fail or hold. */
class GuardStorage extends AgentStorage {
  listFailures = 0;
  listPassesBeforeFailure = 0;
  listGate: Promise<void> | null = null;
  listReached = Promise.withResolvers<void>();
  failNextSnapshot = false;
  snapshotGate: Promise<void> | null = null;
  snapshotReached = Promise.withResolvers<void>();
  activeGate: Promise<void> | null = null;
  activeReached = Promise.withResolvers<void>();

  override async listActive(...args: Parameters<AgentStorage["listActive"]>) {
    this.activeReached.resolve();
    await this.activeGate;
    return super.listActive(...args);
  }

  override async listByWorkspace(workspaceId: string): Promise<StoredAgentRecord[]> {
    if (this.listPassesBeforeFailure > 0) {
      this.listPassesBeforeFailure -= 1;
    } else if (this.listFailures > 0) {
      this.listFailures -= 1;
      throw new Error("agent list unreadable");
    }
    this.listReached.resolve();
    await this.listGate;
    return super.listByWorkspace(workspaceId);
  }

  override async applySnapshot(...args: Parameters<AgentStorage["applySnapshot"]>) {
    const gate = this.snapshotGate;
    this.snapshotGate = null;
    if (gate) {
      this.snapshotReached.resolve();
      await gate;
    }
    if (this.failNextSnapshot) {
      this.failNextSnapshot = false;
      throw new Error("No space left on device");
    }
    return super.applySnapshot(...args);
  }
}

interface Workspace {
  workspaceId: string;
  cwd: string;
  kind: "directory" | "worktree";
  isPaseoOwnedWorktree?: boolean;
  worktreeRoot?: string;
  mainRepoRoot?: string;
}

async function createHarness() {
  const root = await createTempDir("archive-guard-");
  const storage = new GuardStorage(join(root, "agents"), logger);
  const client = new GuardClient();
  const manager = new AgentManager({ clients: { claude: client }, registry: storage, logger });
  const queued = new Set<string>();
  const workspaces: Workspace[] = [];
  const archivedWorkspaces: string[] = [];
  const delivery = { hasPending: (id: string) => queued.has(id) } as AgentMessageDelivery;

  const catalog = (callerAgentId?: string) =>
    createPaseoToolCatalog({
      agentManager: manager,
      agentStorage: storage,
      providerSnapshotManager: {} as ProviderSnapshotManager,
      projectConfigStore: createTestProjectConfigStore(),
      callerAgentId,
      agentMessages: () => delivery,
      paseoHome: join(root, "paseo-home"),
      listActiveWorkspaces: async () =>
        workspaces.filter((workspace) => !archivedWorkspaces.includes(workspace.workspaceId)),
      archiveWorkspaceRecord: async (workspaceId) => {
        archivedWorkspaces.push(workspaceId);
      },
      findWorkspaceIdForCwd: async () => null,
      emitWorkspaceUpdatesForWorkspaceIds: async () => undefined,
      markWorkspaceArchiving: () => undefined,
      clearWorkspaceArchiving: () => undefined,
      assertWorkspaceAutomationAllowed: async () => undefined,
      isCheckoutUntrusted: async () => false,
      github: { invalidate: () => undefined } as unknown as PaseoToolHostDependencies["github"],
      workspaceGitService: {
        getSnapshot: async () => null,
        invalidateWorktrees: () => undefined,
        scheduleRefreshForCwd: () => undefined,
      } as unknown as PaseoToolHostDependencies["workspaceGitService"],
      logger,
    });
  const tool = async (callerAgentId: string | undefined, name: string, args: object) =>
    (await catalog(callerAgentId)).executeTool(name, args);

  async function addWorkspace(workspace: Partial<Workspace> & { workspaceId: string }) {
    const cwd = workspace.cwd ?? (await createTempDir(`ws-${workspace.workspaceId}-`));
    workspaces.push({ kind: "directory", ...workspace, cwd });
    return cwd;
  }

  async function createAgent(
    workspaceId: string,
    options: { parent?: string; internal?: boolean } = {},
  ) {
    const agent = await manager.createAgent(
      { provider: "claude", cwd: root, ...(options.internal ? { internal: true } : {}) },
      undefined,
      {
        workspaceId,
        ...(options.parent ? { labels: { [PARENT_AGENT_ID_LABEL]: options.parent } } : {}),
      },
    );
    return { id: agent.id, session: client.last! };
  }

  async function prompt(agentId: string, text: string) {
    for await (const _event of manager.streamAgent(agentId, text, { clientMessageId: text })) {
      // Drain the turn.
    }
    await manager.flush();
  }

  const isArchived = async (agentId: string) => Boolean((await storage.get(agentId))?.archivedAt);

  return {
    root,
    storage,
    manager,
    queued,
    archivedWorkspaces,
    tool,
    addWorkspace,
    createAgent,
    prompt,
    isArchived,
  };
}

type Harness = Awaited<ReturnType<typeof createHarness>>;

/** A caller and its child target in one workspace; the row then reads the target or not. */
async function callerAndTarget(harness: Harness) {
  await harness.addWorkspace({ workspaceId: "ws-a" });
  const caller = await harness.createAgent("ws-a");
  const target = await harness.createAgent("ws-a", { parent: caller.id });
  const read = () => harness.tool(caller.id, "get_agent_activity", { agentId: target.id });
  const archive = () => harness.tool(caller.id, "archive_agent", { agentId: target.id });
  return { caller, target, read, archive };
}

describe("archive_agent from an agent", () => {
  // Each row leaves exactly one reason standing, so the refusal names it and only it.
  test.each([
    {
      case: "a running turn",
      reason: "it is running a turn",
      arrange: async (h: Harness, t: { id: string; session: GuardSession }) => {
        t.session.holdTurns = true;
        void h.prompt(t.id, "long");
        await vi.waitFor(() => expect(h.manager.getAgent(t.id)?.lifecycle).toBe("running"));
      },
    },
    {
      case: "an initializing session",
      reason: "it is initializing",
      arrange: async (h: Harness, t: { id: string }) => {
        // Registration runs inside the lane; the state is set as a reload mid-way would leave it.
        const agents = (h.manager as unknown as { agents: Map<string, { lifecycle: string }> })
          .agents;
        agents.get(t.id)!.lifecycle = "initializing";
      },
    },
    {
      case: "a pending permission",
      reason: "it has 1 pending permission request(s)",
      arrange: async (h: Harness, t: { id: string; session: GuardSession }) => {
        t.session.requestPermission("perm-1");
        await vi.waitFor(() => expect(h.manager.hasPendingPermissions(t.id)).toBe(true));
      },
    },
    {
      case: "a queued message",
      reason: "it has queued messages",
      arrange: async (h: Harness, t: { id: string }) => {
        h.queued.add(t.id);
      },
    },
    {
      case: "background work",
      reason: "it has background work: watch logs",
      arrange: async (h: Harness, t: { id: string; session: GuardSession }) => {
        // A live task also reads as a pending wakeup; the refusal names it once.
        t.session.pendingWakeup = true;
        t.session.push({
          type: "background_work",
          provider: "claude",
          items: [{ id: "bg-1", kind: "shell", description: "watch logs" }],
        });
        await vi.waitFor(() => expect(h.manager.listAgentBackgroundWork(t.id)).toHaveLength(1));
      },
    },
    {
      case: "background work its provider does not describe",
      reason: `it has background work: tail -f ${"x".repeat(109)}..., tail -f a.log, monitor`,
      arrange: async (h: Harness, t: { id: string; session: GuardSession }) => {
        t.session.push({
          type: "background_work",
          provider: "claude",
          items: [
            { id: "bg-1", kind: "shell", description: null, command: `tail -f ${"x".repeat(200)}` },
            { id: "bg-2", kind: "shell", description: null, command: "tail -f\n  a.log" },
            { id: "bg-3", kind: "monitor", description: null },
          ],
        });
        await vi.waitFor(() => expect(h.manager.listAgentBackgroundWork(t.id)).toHaveLength(3));
      },
    },
    {
      case: "a pending wakeup",
      reason:
        "it has a pending wakeup that has not run (an admitted steer, a task notification or a scheduled wakeup): prompt it once to take a steer or notification, or have it delete a scheduled wakeup",
      arrange: async (_h: Harness, t: { session: GuardSession }) => {
        t.session.pendingWakeup = true;
      },
    },
    {
      case: "a running provider subagent",
      reason: "it has 1 running provider subagent(s)",
      arrange: async (h: Harness, t: { id: string; session: GuardSession }) => {
        t.session.push({
          type: "provider_subagent",
          provider: "claude",
          event: { type: "upsert", id: "sub-1", toolCallId: "call-1", status: "running" },
        });
        await vi.waitFor(async () =>
          expect(await h.manager.listProviderSubagents(t.id)).toHaveLength(1),
        );
      },
    },
    {
      case: "a child in its workspace",
      reason: "it has unarchived children",
      arrange: async (h: Harness, t: { id: string }) => {
        await h.createAgent("ws-a", { parent: t.id });
      },
    },
    {
      case: "a child in another workspace",
      reason: "it has unarchived children",
      arrange: async (h: Harness, t: { id: string }) => {
        await h.addWorkspace({ workspaceId: "ws-other" });
        await h.createAgent("ws-other", { parent: t.id });
      },
    },
  ])("refuses a target with $case, naming it, and changes nothing", async ({ reason, arrange }) => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await arrange(h, target);
    await read();

    const refusal = archive();
    await expect(refusal).rejects.toThrow(`Refused to archive agent ${target.id}: ${reason}`);
    await expect(refusal).rejects.not.toThrow(/;/);
    expect(await h.isArchived(target.id)).toBe(false);
    expect(h.manager.getAgent(target.id)).not.toBeNull();
  });

  // Live work reaches a live agent without the lane, so it can arrive while the archive reads.
  test.each([
    {
      producer: "a provider permission request",
      reason: "it has 1 pending permission request(s)",
      produce: async (_h: Harness, t: { session: GuardSession }) => {
        t.session.requestPermission("perm-late");
      },
    },
    {
      producer: "a queued message",
      reason: "it has queued messages",
      produce: async (h: Harness, t: { id: string }) => {
        h.queued.add(t.id);
      },
    },
    {
      producer: "a stream on the live agent",
      reason: "it is running a turn",
      produce: async (h: Harness, t: { id: string; session: GuardSession }) => {
        t.session.holdTurns = true;
        void h.prompt(t.id, "started while the archive read").catch(() => undefined);
        await vi.waitFor(() => expect(h.manager.getAgent(t.id)?.lifecycle).toBe("running"));
      },
    },
  ])(
    "refuses live work from $producer that arrives during its reads",
    async ({ reason, produce }) => {
      const h = await createHarness();
      const { target, read, archive } = await callerAndTarget(h);
      await read();
      const gate = Promise.withResolvers<void>();
      h.storage.activeReached = Promise.withResolvers<void>();
      h.storage.activeGate = gate.promise;

      const refusal = archive();
      await h.storage.activeReached.promise;
      await produce(h, target);
      gate.resolve();

      await expect(refusal).rejects.toThrow(reason);
      expect(await h.isArchived(target.id)).toBe(false);
      expect(h.manager.getAgent(target.id)).not.toBeNull();
    },
  );

  test("a commit the close drains after the reads counts as a change since the read", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await read();
    const readRevision = h.manager.readActivityRevision.bind(h.manager);
    vi.spyOn(h.manager, "readActivityRevision").mockImplementationOnce(async (id) => {
      const revision = await readRevision(id);
      target.session.push({
        type: "timeline",
        provider: "claude",
        item: { type: "assistant_message", text: "said after the read" },
      });
      return revision;
    });

    await expect(archive()).rejects.toThrow("its activity changed since your last");
    expect(await h.isArchived(target.id)).toBe(false);
  });

  test("names each live child with its state, in any workspace", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await h.addWorkspace({ workspaceId: "ws-other" });
    const near = await h.createAgent("ws-a", { parent: target.id });
    const far = await h.createAgent("ws-other", { parent: target.id });
    await read();

    await expect(archive()).rejects.toThrow(
      `it has unarchived children: ${near.id} (idle), ${far.id} (idle)`,
    );
    expect(await h.isArchived(near.id)).toBe(false);
    expect(await h.isArchived(far.id)).toBe(false);
  });

  test.each([
    {
      case: "no read by the caller",
      reason: "you have not read it with get_agent_activity",
      act: async () => undefined,
    },
    {
      case: "a turn since the read",
      reason: "its activity changed since your last get_agent_activity",
      act: async (h: Harness, targetId: string, read: () => Promise<unknown>) => {
        await read();
        await h.prompt(targetId, "B");
      },
    },
    {
      case: "a rewind since the read",
      reason: "its activity changed since your last get_agent_activity",
      act: async (h: Harness, targetId: string, read: () => Promise<unknown>) => {
        await h.prompt(targetId, "B");
        await read();
        await h.manager.rewind(targetId, "B", "conversation");
      },
    },
  ])("refuses a target with $case", async ({ reason, act }) => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await h.prompt(target.id, "A");
    await act(h, target.id, read);

    await expect(archive()).rejects.toThrow(`Refused to archive agent ${target.id}: ${reason}.`);
    expect(await h.isArchived(target.id)).toBe(false);
  });

  test("a read records the head before the fetch, so a commit during the fetch counts", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    const describeTimeline = h.manager.describeTimeline.bind(h.manager);
    vi.spyOn(h.manager, "describeTimeline").mockImplementationOnce(async (id) => {
      await h.prompt(target.id, "during the read");
      return describeTimeline(id);
    });
    await read();

    await expect(archive()).rejects.toThrow("its activity changed since your last");
  });

  test("lands after a fresh read of an idle, childless target", async () => {
    const h = await createHarness();
    const { caller, target, read, archive } = await callerAndTarget(h);
    const subscriptions: string[] = [];
    h.manager.setAwaitedAgents({
      awaitedCount: (id) => (h.manager.getAgent(id) ? 1 : 0),
      onAwaitedChange: () => () => undefined,
      beginAgentArchive: () => {
        subscriptions.push("hold");
        return () => subscriptions.push("release");
      },
    });
    h.manager.setAgentArchivedCallback((_id, context) => {
      subscriptions.push(`archived by ${context?.actorAgentId}, active: ${context?.wasActive}`);
    });
    await h.prompt(target.id, "A");
    await read();

    await expect(archive()).resolves.toMatchObject({ structuredContent: { success: true } });
    expect(await h.isArchived(target.id)).toBe(true);
    // Subscriptions skip the actor, tell the others about an active target, and drop what the
    // close emits.
    expect(subscriptions).toEqual(["hold", `archived by ${caller.id}, active: true`, "release"]);
  });

  test("drops the restart resume the target still waits for", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await read();
    const owed = new Set([target.id]);
    h.manager.setPendingResumes({
      hasPending: (id) => owed.has(id),
      supersedePending: () => false,
      cancelPending: (id) =>
        owed.delete(id) ? { dropped: true, persisted: Promise.resolve() } : null,
    });

    await expect(archive()).resolves.toMatchObject({ structuredContent: { success: true } });
    expect(await h.isArchived(target.id)).toBe(true);
    expect(owed.size).toBe(0);
  });

  test("the check reads the target when its lane entry runs, not when the call arrives", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await read();
    const gate = Promise.withResolvers<void>();
    h.storage.snapshotReached = Promise.withResolvers<void>();
    h.storage.snapshotGate = gate.promise;
    const entered = vi.spyOn(h.manager, "archiveAgentGuarded");

    const write = h.manager.updateAgentMetadata(target.id, { title: "holds the lane" });
    await h.storage.snapshotReached.promise;
    const guarded = archive();
    await vi.waitFor(() => expect(entered).toHaveBeenCalled());
    target.session.holdTurns = true;
    void h.prompt(target.id, "started while the archive queued").catch(() => undefined);
    await vi.waitFor(() => expect(h.manager.getAgent(target.id)?.lifecycle).toBe("running"));
    gate.resolve();
    await write;

    await expect(guarded).rejects.toThrow("it is running a turn");
    expect(h.manager.getAgent(target.id)?.lifecycle).toBe("running");
  });

  test("queued behind an unguarded archive it runs its own check, not the other's result", async () => {
    const h = await createHarness();
    const { target, archive } = await callerAndTarget(h);
    const gate = Promise.withResolvers<void>();
    h.storage.failNextSnapshot = true;
    h.storage.snapshotGate = gate.promise;
    const entered = vi.spyOn(h.manager, "archiveAgentGuarded");

    const unguarded = h.manager.archiveAgentForClient(target.id);
    await h.storage.snapshotReached.promise;
    const guarded = archive();
    await vi.waitFor(() => expect(entered).toHaveBeenCalled());
    gate.resolve();

    await expect(unguarded).rejects.toThrow("No space left on device");
    await expect(guarded).rejects.toThrow("you have not read it with get_agent_activity");
  });

  test("an unguarded archive queued behind a refused one never takes its refusal", async () => {
    const h = await createHarness();
    const { target, archive } = await callerAndTarget(h);
    const gate = Promise.withResolvers<void>();
    h.storage.activeReached = Promise.withResolvers<void>();
    h.storage.activeGate = gate.promise;

    const guarded = archive();
    await h.storage.activeReached.promise;
    const unguarded = h.manager.archiveAgentForClient(target.id);
    gate.resolve();

    await expect(guarded).rejects.toThrow("Refused to archive agent");
    await expect(unguarded).resolves.toMatchObject({ archivedAt: expect.any(String) });
    expect(await h.isArchived(target.id)).toBe(true);
  });

  test("a prompt sent during the archive never runs on the archived agent", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await read();
    const gate = Promise.withResolvers<void>();
    h.storage.snapshotReached = Promise.withResolvers<void>();
    h.storage.snapshotGate = gate.promise;

    // The archive holds the lane before it marks the record, so the prompt reads it unarchived.
    const archived = archive();
    await h.storage.snapshotReached.promise;
    const sent = sendPreparedPromptToAgent({
      agentManager: h.manager,
      agentStorage: h.storage,
      agentId: target.id,
      prompt: "late",
      unarchive: false,
      logger,
    });
    gate.resolve();

    await expect(archived).resolves.toMatchObject({ structuredContent: { success: true } });
    await expect(sent).resolves.toMatchObject({ disposition: "turn_started" });
    expect(await h.isArchived(target.id)).toBe(true);
    expect(target.session.turnsStarted).toBe(0);
    expect(h.manager.getAgent(target.id)).toBeNull();
  });

  test("a stream that reaches an archived agent after the lane refuses instead of loading it", async () => {
    const h = await createHarness();
    const { target, read, archive } = await callerAndTarget(h);
    await read();
    await archive();

    await expect(h.prompt(target.id, "late")).rejects.toThrow(`Agent is archived: ${target.id}`);
    expect(h.manager.getAgent(target.id)).toBeNull();
  });
});

describe("archive_workspace from an agent", () => {
  test.each([false, true])(
    "refuses while an agent of the workspace lives with force=%s, naming it, and touches nothing",
    async (force) => {
      const h = await createHarness();
      await h.addWorkspace({ workspaceId: "ws-caller" });
      await h.addWorkspace({ workspaceId: "ws-b" });
      const caller = await h.createAgent("ws-caller");
      const seat = await h.createAgent("ws-b", { parent: caller.id });

      await expect(
        h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b", force }),
      ).rejects.toThrow(
        `Refused to archive workspace ws-b: these agents are not archived: ${seat.id} (`,
      );
      expect(h.archivedWorkspaces).toEqual([]);
      expect(await h.isArchived(seat.id)).toBe(false);
    },
  );

  test("refuses the caller's own workspace while the caller lives", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-a" });
    const caller = await h.createAgent("ws-a");

    await expect(h.tool(caller.id, "archive_workspace", { workspaceId: "ws-a" })).rejects.toThrow(
      `these agents are not archived: ${caller.id} (`,
    );
    expect(h.archivedWorkspaces).toEqual([]);
  });

  test("refuses when the agent list cannot be read, even once", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const caller = await h.createAgent("ws-caller");
    const stored = await h.createAgent("ws-b", { parent: caller.id });
    await h.manager.closeAgent(stored.id);
    h.storage.listFailures = 1;

    await expect(h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b" })).rejects.toThrow(
      "agent list unreadable",
    );
    expect(h.archivedWorkspaces).toEqual([]);
    expect(await h.isArchived(stored.id)).toBe(false);
  });

  test("stops before the workspace record when its teardown cannot list the agents", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const caller = await h.createAgent("ws-caller");
    h.storage.listPassesBeforeFailure = 1;
    h.storage.listFailures = 1;

    await expect(h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b" })).rejects.toThrow(
      "agent list unreadable",
    );
    expect(h.archivedWorkspaces).toEqual([]);
  });

  test("stops before the workspace record when an agent archive fails", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const caller = await h.createAgent("ws-caller");
    const internal = await h.createAgent("ws-b", { internal: true });
    internal.session.failClose = true;

    await expect(h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b" })).rejects.toThrow(
      "session would not close",
    );
    expect(h.archivedWorkspaces).toEqual([]);
  });

  test.each([
    {
      admission: "an agent created",
      admit: (h: Harness) => h.createAgent("ws-b"),
      arrange: async () => undefined as string | undefined,
    },
    {
      admission: "an agent imported",
      admit: (h: Harness) =>
        h.manager.importProviderSession({
          provider: "claude",
          providerHandleId: "imported-session",
          cwd: h.root,
          workspaceId: "ws-b",
        }),
      arrange: async () => undefined as string | undefined,
    },
    {
      admission: "an agent unarchived",
      admit: (h: Harness, id?: string) => h.manager.unarchiveSnapshot(id!),
      arrange: async (h: Harness) => {
        const agent = await h.createAgent("ws-b");
        await h.manager.archiveAgentForClient(agent.id);
        return agent.id;
      },
    },
  ])("refuses $admission into the workspace while it archives", async ({ admit, arrange }) => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const caller = await h.createAgent("ws-caller");
    const existing = await arrange(h);
    const gate = Promise.withResolvers<void>();
    h.storage.listReached = Promise.withResolvers<void>();
    h.storage.listGate = gate.promise;

    const archived = h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b" });
    await h.storage.listReached.promise;
    const admitted = admit(h, existing);
    await expect(admitted).rejects.toThrow("Workspace ws-b is being archived");
    gate.resolve();

    await expect(archived).resolves.toMatchObject({ structuredContent: { workspaceId: "ws-b" } });
    const left = await h.storage.listByWorkspace("ws-b");
    expect(left.filter((record) => !record.archivedAt)).toEqual([]);
    expect(h.manager.listAgents().filter((agent) => agent.workspaceId === "ws-b")).toEqual([]);
  });

  test("an internal agent neither blocks the archive nor survives it", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const caller = await h.createAgent("ws-caller");
    const internal = await h.createAgent("ws-b", { internal: true });

    await expect(
      h.tool(caller.id, "archive_workspace", { workspaceId: "ws-b" }),
    ).resolves.toMatchObject({ structuredContent: { workspaceId: "ws-b" } });
    expect(h.archivedWorkspaces).toEqual(["ws-b"]);
    expect(h.manager.getAgent(internal.id)).toBeNull();
  });

  test("blocks a dirty worktree until force after its agents are archived", async () => {
    const h = await createHarness();
    const repo = join(h.root, "repo");
    const worktree = join(h.root, "paseo-home", "worktrees", "repo", "wt");
    await mkdir(repo, { recursive: true });
    const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, stdio: "pipe" });
    git("init", "-b", "main");
    git(
      "-c",
      "user.email=t@example.com",
      "-c",
      "user.name=T",
      "commit",
      "--allow-empty",
      "-m",
      "i",
    );
    git("worktree", "add", "-b", "wt", worktree);
    await writeFile(join(worktree, "uncommitted.txt"), "work\n");
    await h.addWorkspace({ workspaceId: "ws-caller" });
    await h.addWorkspace({
      workspaceId: "ws-wt",
      cwd: worktree,
      kind: "worktree",
      isPaseoOwnedWorktree: true,
      worktreeRoot: worktree,
      mainRepoRoot: repo,
    });
    const caller = await h.createAgent("ws-caller");
    const seat = await h.createAgent("ws-wt", { parent: caller.id });
    await h.tool(caller.id, "get_agent_activity", { agentId: seat.id });
    await h.tool(caller.id, "archive_agent", { agentId: seat.id });

    await expect(
      h.tool(caller.id, "archive_workspace", { workspaceId: "ws-wt" }),
    ).resolves.toMatchObject({
      isError: true,
      structuredContent: {
        workspaceId: "ws-wt",
        blocked: true,
        warnings: [expect.any(Object)],
      },
    });
    expect(h.archivedWorkspaces).toEqual([]);
    expect(existsSync(join(worktree, "uncommitted.txt"))).toBe(true);
    await expect(
      h.tool(caller.id, "archive_workspace", { workspaceId: "ws-wt", force: true }),
    ).resolves.toMatchObject({
      structuredContent: { workspaceId: "ws-wt", removedDirectory: true },
    });
    expect(existsSync(worktree)).toBe(false);
  });
});

describe("unguarded archives", () => {
  test("the top-level catalog archives a running, unread agent and a workspace with agents", async () => {
    const h = await createHarness();
    await h.addWorkspace({ workspaceId: "ws-a" });
    await h.addWorkspace({ workspaceId: "ws-b" });
    const target = await h.createAgent("ws-a");
    const seat = await h.createAgent("ws-b");
    target.session.holdTurns = true;
    void h.prompt(target.id, "long").catch(() => undefined);
    await vi.waitFor(() => expect(h.manager.getAgent(target.id)?.lifecycle).toBe("running"));

    await expect(h.tool(undefined, "archive_agent", { agentId: target.id })).resolves.toMatchObject(
      {
        structuredContent: { success: true },
      },
    );
    await expect(
      h.tool(undefined, "archive_workspace", { workspaceId: "ws-b" }),
    ).resolves.toMatchObject({ structuredContent: { workspaceId: "ws-b" } });

    expect(await h.isArchived(target.id)).toBe(true);
    expect(await h.isArchived(seat.id)).toBe(true);
  });

  test("a daemon refuses an agent's unread archive and serves the websocket and top-level ones", async () => {
    const daemon = await createTestPaseoDaemon({
      agentClients: createTestAgentClients(),
      pluginsEnabled: false,
    });
    const cwd = await createTempDir("archive-guard-daemon-");
    const client = new DaemonClient({ url: `ws://127.0.0.1:${daemon.port}/ws` });
    const mcp = async (callerAgentId?: string) => {
      const url = new URL(`http://127.0.0.1:${daemon.port}/_internal/mcp/agents`);
      if (callerAgentId) url.searchParams.set("callerAgentId", callerAgentId);
      const session = new Client({ name: "archive-guard-test", version: "1.0.0" });
      // The owner socket serves the caller the query names.
      await session.connect(
        new StreamableHTTPClientTransport(url, {
          requestInit: ownerRequest(daemon.ownerEndpoint!),
        }),
      );
      return session;
    };
    try {
      await client.connect();
      const create = () => client.createAgent({ config: { provider: "codex", cwd } });
      const [caller, viaAgent, viaSocket, viaTopLevel] = [
        await create(),
        await create(),
        await create(),
        await create(),
      ];
      const scoped = await mcp(caller.id);
      const topLevel = await mcp();
      try {
        const refused = await scoped.callTool({
          name: "archive_agent",
          arguments: { agentId: viaAgent.id },
        });
        expect(refused.isError).toBe(true);
        expect(JSON.stringify(refused.content)).toContain("you have not read it");
        await scoped.callTool({ name: "get_agent_activity", arguments: { agentId: viaAgent.id } });
        const landed = await scoped.callTool({
          name: "archive_agent",
          arguments: { agentId: viaAgent.id },
        });
        expect(landed.isError).toBeFalsy();

        await expect(client.archiveAgent(viaSocket.id)).resolves.toMatchObject({
          archivedAt: expect.any(String),
        });
        const top = await topLevel.callTool({
          name: "archive_agent",
          arguments: { agentId: viaTopLevel.id },
        });
        expect(top.isError).toBeFalsy();
      } finally {
        await scoped.close();
        await topLevel.close();
      }
      for (const agent of [viaAgent, viaSocket, viaTopLevel]) {
        const fetched = await client.fetchAgent({ agentId: agent.id });
        expect(fetched?.agent.archivedAt).toEqual(expect.any(String));
      }
    } finally {
      await client.close();
      await daemon.close();
    }
  }, 60_000);
});
