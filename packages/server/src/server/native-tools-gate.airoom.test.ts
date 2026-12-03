// AIROOM-PATCH coverage (native-tools-injection-independent).
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import pino from "pino";
import { expect, test } from "vitest";

import type {
  AgentClient,
  AgentLaunchContext,
  AgentSessionConfig,
} from "./agent/agent-sdk-types.js";
import { PASEO_MCP_SERVER_NAME } from "./agent/runtime-mcp-config.js";
import { createPaseoDaemon } from "./bootstrap.js";
import { loadConfig } from "./config.js";
import { isNativePaseoToolsEnabled } from "./native-tools-gate.js";
import { DaemonClient } from "./test-utils/daemon-client.js";
import { createTestAgentClient } from "./test-utils/fake-agent-client.js";

interface Launch {
  config: AgentSessionConfig;
  context: AgentLaunchContext | undefined;
}

// A client that records each launch. With native Paseo tools the manager strips the injected
// server from the launch, so injection is read on a client without them.
function createRecordingClient(
  provider: "claude" | "codex",
  supportsNativePaseoTools: boolean,
  launches: Launch[],
): AgentClient {
  const inner = createTestAgentClient(provider);
  const client: AgentClient = Object.create(inner);
  Object.defineProperty(client, "capabilities", {
    value: { ...inner.capabilities, supportsNativePaseoTools },
  });
  client.createSession = (config, launchContext) => {
    launches.push({ config, context: launchContext });
    return inner.createSession(config, launchContext);
  };
  return client;
}

// MCP injection ("Enable tools" since #11189, the legacy injectIntoAgents read through it)
// only decides whether agents get the injected MCP server; the native tool catalog, and the
// tools in it, follow mcp.enabled alone, at start and through every live change: injection
// through a config patch, mcp.enabled through a config reload. Each step launches a new agent
// and reads what it got.
test("an agent gets native Paseo tools exactly while MCP is enabled, and the injected server only while injection is on", async () => {
  const paseoHomeRoot = await mkdtemp(path.join(os.tmpdir(), "paseo-native-tools-"));
  const paseoHome = path.join(paseoHomeRoot, ".paseo");
  const staticDir = await mkdtemp(path.join(os.tmpdir(), "paseo-static-"));
  await mkdir(paseoHome, { recursive: true });
  const configPath = path.join(paseoHome, "config.json");
  async function writeMcp(mcp: { enabled: boolean; injectIntoAgents: boolean }): Promise<void> {
    const persisted = { version: 1, daemon: { listen: "127.0.0.1:0", mcp } };
    await writeFile(configPath, `${JSON.stringify(persisted, null, 2)}\n`, "utf-8");
  }
  await writeMcp({ enabled: true, injectIntoAgents: false });

  const native: Launch[] = [];
  const mcpOnly: Launch[] = [];
  const config = loadConfig(paseoHome, { env: {} });
  config.staticDir = staticDir;
  config.agentClients = {
    claude: createRecordingClient("claude", true, native),
    codex: createRecordingClient("codex", false, mcpOnly),
  };
  config.agentStoragePath = path.join(paseoHome, "agents");
  const daemon = await createPaseoDaemon(config, pino({ level: "silent" }));
  let client: DaemonClient | null = null;

  async function launch(): Promise<{ tools: boolean; injected: boolean }> {
    for (const provider of ["claude", "codex"])
      await daemon.agentManager.createAgent({ provider, cwd: staticDir }, undefined, {
        workspaceId: undefined,
      });
    return {
      tools: native.at(-1)?.context?.paseoTools?.tools.has("send_agent_prompt") ?? false,
      injected: mcpOnly.at(-1)?.config.mcpServers?.[PASEO_MCP_SERVER_NAME] !== undefined,
    };
  }

  try {
    // Before the listen, the startup switch alone decides: an agent can launch from assembly on.
    expect(await launch()).toEqual({ tools: true, injected: false });
    await daemon.start();
    const target = daemon.getListenTarget();
    if (!target || target.type !== "tcp") throw new Error("Expected a TCP listener");
    client = new DaemonClient({ url: `ws://127.0.0.1:${target.port}/ws`, appVersion: "0.12.0" });
    await client.connect();

    expect(await launch()).toEqual({ tools: true, injected: false });
    await client.patchDaemonConfig({ mcp: { injectIntoAgents: true } });
    expect(await launch()).toEqual({ tools: true, injected: true });
    await client.patchDaemonConfig({ mcp: { injectIntoAgents: false } });
    expect(await launch()).toEqual({ tools: true, injected: false });
    await writeMcp({ enabled: false, injectIntoAgents: false });
    await client.reloadDaemonConfig();
    expect(await launch()).toEqual({ tools: false, injected: false });
    await writeMcp({ enabled: true, injectIntoAgents: false });
    await client.reloadDaemonConfig();
    expect(await launch()).toEqual({ tools: true, injected: false });
  } finally {
    await client?.close();
    await daemon.stop();
    await rm(paseoHomeRoot, { recursive: true, force: true });
    await rm(staticDir, { recursive: true, force: true });
  }
}, 30_000);

test("an absent mcp.enabled leaves the native catalog available, as upstream defaults it", () => {
  expect(isNativePaseoToolsEnabled(undefined)).toBe(true);
});
