import {
  getPaseoToolLeafName,
  normalizeToolName,
} from "@getpaseo/protocol/tool-name-normalization";
import type { ToolCallTimelineItem } from "../../agent-sdk-types.js";

export type FinishActivityEvent =
  | { type: "turn_started" }
  | { type: "turn_completed" }
  | {
      type: "tool_call";
      callId: string;
      name: string;
      status: ToolCallTimelineItem["status"];
    };

export interface ReportTracker {
  /** The watched child sent an agent message to its caller during this turn. */
  markReported(): void;
  /** Live child stream activity that shows whether substantive work continued after reporting. */
  onActivity(event: FinishActivityEvent): void;
  /** True when the child already messaged its caller and started no further tool work since. */
  isReported(): boolean;
}

export function isSendAgentPromptTool(name: string): boolean {
  const normalized = normalizeToolName(name);
  if (normalized === "send_agent_prompt") return true;
  if (getPaseoToolLeafName(normalized) === "send_agent_prompt") return true;
  return (
    normalized === "paseo_send_agent_prompt" ||
    normalized === "mcp_paseo_send_agent_prompt" ||
    normalized.endsWith("__send_agent_prompt") ||
    normalized.endsWith(".send_agent_prompt")
  );
}

/**
 * Tracks whether a watched child already reported to its caller at the end of its current turn.
 * A child that sends a message and wraps up does not need a duplicate `finished` wakeup; a child
 * that runs further tools or starts a new turn clears the mark so its later completion still fires.
 */
export function createReportTracker(options: { remote: boolean }): ReportTracker {
  let reported = false;
  let workedAfterReport = false;
  // A watch starts for turn 1; only a turn_started after a completed turn begins a later turn.
  // Ignoring turn 1's own turn_started prevents a late remote observation frame from clearing a
  // report that already arrived over the send route.
  let turnEnded = false;
  // On a remote child, the send_agent_message RPC can reach the caller's host slightly before
  // earlier tool_call frames drain on the observation WebSocket. Once the matching send tool
  // arrives on the stream, anything before it is discarded and later tools still clear the mark.
  let awaitingSendTool = false;
  // AIROOM-PATCH(wakeup-each): a report made while no tool ran came from a call the stream has
  // not announced yet (Codex announces a command after it starts), so the next call to start is
  // that one, not new work. A send tool's own frame ends the wait.
  let adoptNextCall = false;
  const activeToolCalls = new Set<string>();
  const activeSendCalls = new Set<string>();

  return {
    markReported() {
      reported = true;
      workedAfterReport = false;
      awaitingSendTool = options.remote && activeSendCalls.size === 0;
      adoptNextCall = activeToolCalls.size === 0 && activeSendCalls.size === 0; // AIROOM-PATCH(wakeup-each)
    },
    onActivity(event) {
      if (event.type === "turn_completed") {
        turnEnded = true;
        return;
      }
      if (event.type === "turn_started") {
        if (!turnEnded) return;
        turnEnded = false;
        reported = false;
        workedAfterReport = false;
        awaitingSendTool = false;
        adoptNextCall = false; // AIROOM-PATCH(wakeup-each)
        activeToolCalls.clear();
        activeSendCalls.clear();
        return;
      }
      if (isSendAgentPromptTool(event.name)) {
        if (event.status === "running") activeSendCalls.add(event.callId);
        else activeSendCalls.delete(event.callId);
        adoptNextCall = false; // AIROOM-PATCH(wakeup-each)
        if (awaitingSendTool) {
          awaitingSendTool = false;
          workedAfterReport = false;
        }
        return;
      }
      if (event.status === "running") {
        // AIROOM-PATCH(wakeup-each): an update of a call already running is no new work (pi
        // re-emits `running` with each chunk of output), and the call a report waited for is not.
        if (activeToolCalls.has(event.callId)) return;
        activeToolCalls.add(event.callId);
        if (adoptNextCall) {
          // AIROOM-PATCH(wakeup-each): the call the report waited for, adopted once.
          adoptNextCall = false;
          return;
        }
        if (reported) workedAfterReport = true;
      } else {
        const wasActive = activeToolCalls.delete(event.callId);
        if (!wasActive && reported) workedAfterReport = true;
      }
    },
    isReported() {
      return reported && !workedAfterReport;
    },
  };
}
