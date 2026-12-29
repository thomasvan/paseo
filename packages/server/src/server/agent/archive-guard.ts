// AIROOM-PATCH(archive-guard)
import type { DaemonCaller } from "../authorization/index.js";
import type { AgentBackgroundWorkInput } from "./background-work/index.js";

/**
 * An agent's archive of another agent, or of a workspace, refuses on live work it would lose.
 * Only an agent-scoped tool call is guarded; the app, the CLI and the daemon archive as before.
 */

/** What the guarded archive of one agent reads beyond the agent manager. */
export interface AgentArchiveGuard {
  callerAgentId: string;
  /** The account behind the calling agent, passed on to the lifecycle hooks. */
  caller?: DaemonCaller;
  /** Queued messages that will be delivered without a new prompt; a held queue does not count. */
  hasQueuedMessage: (agentId: string) => boolean;
}

/**
 * The agent's timeline head as `epoch:seq:retirements`, or `none` with no history. A commit, a
 * rewind and an epoch change each move it.
 */
export function formatActivityRevision(
  head: { epoch: string; seq: number; retirementCount: number } | null,
): string {
  return head ? `${head.epoch}:${head.seq}:${head.retirementCount}` : "none";
}

/** One caller's read of one target. */
export function activityReadKey(callerAgentId: string, agentId: string): string {
  return `${callerAgentId}\u0000${agentId}`;
}

const COMMAND_NAME_MAX_CHARS = 120;

/**
 * What a refusal calls one piece of background work: its description, else its command on one
 * line and cut to length (Codex describes no shell), else its kind.
 */
export function nameBackgroundWork(item: AgentBackgroundWorkInput): string {
  if (item.description) return item.description;
  const command = item.command?.replace(/\s+/g, " ").trim();
  if (!command) return item.kind;
  if (command.length <= COMMAND_NAME_MAX_CHARS) return command;
  return `${command.slice(0, COMMAND_NAME_MAX_CHARS - 3)}...`;
}

export class AgentArchiveRefusedError extends Error {
  constructor(
    readonly agentId: string,
    readonly reasons: readonly string[],
  ) {
    super(
      `Refused to archive agent ${agentId}: ${reasons.join("; ")}. Nothing was changed. ` +
        "Stop its turn (cancel_agent), answer or deny its permissions, archive its children, " +
        "read it with get_agent_activity, then archive it again.",
    );
    this.name = "AgentArchiveRefusedError";
  }
}

export class WorkspaceArchiveRefusedError extends Error {
  constructor(
    readonly workspaceId: string,
    readonly agents: readonly string[],
  ) {
    super(
      `Refused to archive workspace ${workspaceId}: these agents are not archived: ` +
        `${agents.join(", ")}. Nothing was changed. Archive each with archive_agent first.`,
    );
    this.name = "WorkspaceArchiveRefusedError";
  }
}

export class WorkspaceAdmissionRefusedError extends Error {
  constructor(readonly workspaceId: string) {
    super(`Workspace ${workspaceId} is being archived; it takes no new or restored agent`);
    this.name = "WorkspaceAdmissionRefusedError";
  }
}
