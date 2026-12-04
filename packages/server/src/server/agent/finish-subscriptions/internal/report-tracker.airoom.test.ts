// AIROOM-PATCH(wakeup-each): the report tracker on the stream shapes a provider's shell call has
// when the call itself carries the child's report, as observed on a seat instance.
import { expect, test } from "vitest";
import { createReportTracker, type FinishActivityEvent } from "./report-tracker.js";

const call = (callId: string, status: "running" | "completed"): FinishActivityEvent => ({
  type: "tool_call",
  callId,
  name: "shell",
  status,
});

test("pi: running updates of the call that reported are no new work", () => {
  const tracker = createReportTracker({ remote: false });
  tracker.onActivity(call("bash", "running"));
  tracker.markReported();
  tracker.onActivity(call("bash", "running"));
  tracker.onActivity(call("bash", "running"));
  tracker.onActivity(call("bash", "completed"));
  expect(tracker.isReported()).toBe(true);
});

test("Codex: the call announced after the report it made is no new work, and a later call is", () => {
  const tracker = createReportTracker({ remote: false });
  tracker.markReported();
  tracker.onActivity(call("exec-report", "running"));
  tracker.onActivity(call("exec-report", "completed"));
  expect(tracker.isReported()).toBe(true);
  tracker.onActivity(call("exec-next", "running"));
  expect(tracker.isReported()).toBe(false);
});

test("remote: a report whose send frame arrives after it leaves no call to adopt, so a new call is work", () => {
  const tracker = createReportTracker({ remote: true });
  tracker.markReported();
  tracker.onActivity({
    type: "tool_call",
    callId: "send",
    name: "mcp__paseo__send_agent_prompt",
    status: "running",
  });
  expect(tracker.isReported()).toBe(true);
  tracker.onActivity(call("exec-next", "running"));
  expect(tracker.isReported()).toBe(false);
});
