// AIROOM-PATCH(native-tools-injection-independent): fork-owned gate module.
//
// Upstream gates the native Paseo tool catalog on its one "Enable tools" switch
// (`tools.enabled`, which a config without it reads from the legacy
// `mcp.enabled && mcp.injectIntoAgents`), the same switch that injects the daemon's
// MCP server into agents. A deployment can serve MCP to each agent through its own
// caller-scoped servers and run injection off, while still wanting native tools for
// the providers whose `paseoTools` policy enables them. So the catalog's master
// switch follows the MCP stack being enabled, and "Enable tools" controls only the
// injected MCP server.
import type { ResolvedDaemonToolsConfig } from "./tools-config.js";

/**
 * Whether the native Paseo tool catalog is available at all, independent of
 * whether the daemon injects its MCP server into agents. The per-provider policy
 * (`ProviderPaseoToolsPolicy`) and the tool groups remain the gates on top of this.
 */
export function isNativePaseoToolsEnabled(mcpEnabled: boolean | undefined): boolean {
  return (mcpEnabled ?? true) !== false;
}

/** The tools config a catalog is built from: upstream's groups, the fork's master switch. */
export function nativePaseoToolsConfig(
  tools: ResolvedDaemonToolsConfig,
  mcpEnabled: boolean | undefined,
): ResolvedDaemonToolsConfig {
  return { ...tools, enabled: isNativePaseoToolsEnabled(mcpEnabled) };
}
