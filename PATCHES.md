# PATCHES

Local patches carried on `airoom/patches` (fork `thomasvan/paseo`) on top of upstream
`getpaseo/paseo`. A patch is a change this fork makes to upstream code; git holds how each one
came to be, and this file says what each one does now, why, and how to carry it through a sync.

In a file upstream owns, every hunk of `git diff -U0 <PREVIOUS_TARGET> HEAD -- packages/` carries
`AIROOM-PATCH(<name>)` in its own added lines or in the comment lines directly above its first
changed line, and so does every named declaration a changed line touches, except those listed
here. A file the fork adds whole is marked by a header at its top, `AIROOM-PATCH(<name>)` or
`AIROOM-PATCH coverage (<name>)`; the one exception is the fork guard
`create-agent/create.airoom.test.ts`, which has no marker. A declaration is the innermost
function, method, constructor or accessor (nested and object-literal methods included), class
property, interface or type-literal member, type alias, module-level variable, import, or `test`,
`it` or `describe` call (named by its title) around a changed line; local variables, object-literal
properties, parameters and log-object keys belong to the declaration around them. It is marked when
the marker sits in its own changed lines, in the comment lines directly above its first changed
line, or directly above the declaration; a declaration the fork added whole inside a marked one is
covered by it. A changed line outside any declaration is its own site. A marker elsewhere in a big
function covers neither its other hunks nor its other declarations, so the list names each unmarked
hunk by the declaration it changes, and each unmarked declaration, whether or not its hunk holds
another declaration's marker. Entries are grouped by patch and name each declaration in full, the
file once.

- `codex-foreground-release`: `AgentSession.releaseForegroundTurn` in `agent-sdk-types.ts`;
  `wrapSessionProvider` in `provider-registry.ts` (its `releaseForegroundTurn` forward);
  `ControlledInterruptSession.heldForegroundTurnId` in `agent-manager.test.ts`.
- `compact-reserves-turn`: in `providers/codex-app-server-agent.ts`,
  `CodexAppServerAgentSession.flushRootTurnAnnouncementWaiters`, in the return type of
  `CodexAppServerAgentSession.tryHandleOutOfBand` the `startsTurn?: boolean` member and the `run`
  signature beside it, which is only reflowed, and the `announced.cancel()` and
  `await announced.promise` lines of `CodexAppServerAgentSession.executeCompactCommand`.
- `agent-send-interrupt`: `addSendOptions` in `cli/src/commands/agent/send.ts` (the `--behavior`
  help text); in `tools/paseo-tools.ts`, `createToolCatalog`'s `send_agent_prompt` behavior text (the
  `activeTurnBehavior` description, "Default "interrupt": …") and tool summary ("Send a message to
  another agent. The response returns at once. …"); the changed rows of the `it` "$behavior from
  agent-scoped=$agentScoped to a working agent (steering: $steering) is $outcome" in the describe
  "send_agent_prompt MCP tool" of `mcp-server.test.ts`.
- `provider-system-prompt-file`: `AcpRuntime.open` in `plugin/src/server/acp-internal/connection.ts`
  (its `readProviderSystemPrompt` read and the `systemPrompt` it passes), and the generated
  `website/public/schemas/paseo.config.v1.json`, whose JSON cannot carry a marker.
- `interrupted-turn-tasks`: in `providers/claude/agent.ts`, `INTERRUPTED_TURN_TASK_STOP_TIMEOUT_MS`,
  `ClaudeAgentSession.startedCommandUuidsBeforeInit` and
  `ClaudeAgentSession.unboundShellTaskInterrupt` (the marker sits above the property before them).
- Test-only: the imports a marked test needs, in `mcp-server.test.ts` (from
  `./providers/pi/agent.js` and `./providers/pi/test-utils/fake-pi.js`) and in
  `providers/codex-app-server-agent.test.ts` (from `../../test-utils/agent-messages.js`); and the
  fork guards of _Where the tests live_: the test "refuses a manual run while a scheduled claim is in flight" in
  the describe "ScheduleService" of `schedule/service.test.ts`; in `mcp-server.test.ts`, the `it`
  "excludes an archived agent that is also live from list_agents" in the describe "agent snapshot
  MCP serialization", and the describe "an agent's slash command to a closed agent" with its `it`
  "runs out of band after the agent loads, and starts no turn"; and the fork-only
  `create-agent/create.airoom.test.ts`, which has no marker.

Test rows a patch adds to an upstream suite are named in its section, and fork-only test files
open with a header in either form, as above. When a hunk conflicts, re-apply the patch's intent
onto upstream's current shape from its section below; do not restore an old diff. Find the
unmarked sites by walking `git diff -U0 <PREVIOUS_TARGET> HEAD -- packages/` hunk by hunk, not by
the markers.

## Current upstream sync

`airoom/patches` carries upstream tag `v0.22.3` (commit
`065d94f59e1d684b2290a5cd95860081164ada4e`, tag object `ce3f1796f808742e15e9a1b8764c5fa937116d91`),
merged by its OID into the previous sync commit. The gate under _Sync procedure_ admits it by the
release-tag path: its exception list names the five backports read against their `main`
counterparts (#14294, #13973 and #14389's three), and every other `+` commit is release metadata.
The next sync's `PREVIOUS_TARGET` is `065d94f59e1d684b2290a5cd95860081164ada4e`.

`git merge-tree --merge-base=<PREVIOUS_TARGET>` shows only the patches' conflicts: 12 here, against
72 with git's own base, which predates the previous target's release branch.

The fork does not edit `public-docs/`, which no seat reads; it describes stock Paseo.

The room's seats reach the Paseo tools through Paseo's own injection (`daemon.tools.enabled:
true`): the agent route `/_internal/mcp/agents` serves only an agent's token, the daemon password
or the owner socket. A Claude seat takes the tools in process, through an SDK MCP server over the
same caller-scoped catalog; other providers keep their delivery.

A transcript an earlier fork build wrote with `body="raw"` replays through upstream's
`COMPAT(leadingPaseoSystemEnvelope)` parser, which unescapes the body as XML: a body holding a raw
`<`, `>` or bare `&` falls back to a plain user row without its sender.

Two behaviours are upstream's, not the fork's: an urgent slash command beside messages still in
their quiet window, sent to a closed agent that is not archived, runs alone ahead of them; and a
batch a Codex compaction, a transient dispatch error or a run-start timeout refuses is held for
the recipient's next prompt (#11424, #11915), which `compact-reserves-turn` keeps from happening
for a compaction.

## The patches

| Patch                                                         | What it fixes                                                                                 | Upstream                                                                                                                                                                                                                                         |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`codex-foreground-release`](#codex-foreground-release)       | a Codex session's foreground slot is released on every path that ends its turn                | issue [#11316](https://github.com/getpaseo/paseo/issues/11316), whose unidentified-turn interrupt #12505 fixes; issue [#3256](https://github.com/getpaseo/paseo/issues/3256) and PR [#4041](https://github.com/getpaseo/paseo/pull/4041), closed |
| [`agent-send-interrupt`](#agent-send-interrupt)               | an agent's unflagged send interrupts a running turn                                           | Discussion [#7526](https://github.com/getpaseo/paseo/discussions/7526)                                                                                                                                                                           |
| [`interrupted-turn-tasks`](#interrupted-turn-tasks)           | an interrupted Claude turn's shell commands end, its background ones included                 | PR [#7524](https://github.com/getpaseo/paseo/pull/7524), issue [#7521](https://github.com/getpaseo/paseo/issues/7521), both open                                                                                                                 |
| [`compact-reserves-turn`](#compact-reserves-turn)             | agent messages queued behind an urgent Codex `/compact` wait for the compaction, not get lost | issue [#11278](https://github.com/getpaseo/paseo/issues/11278), open                                                                                                                                                                             |
| [`plugin-acp-startup-stderr`](#plugin-acp-startup-stderr)     | retain bounded child stderr on plugin ACP initialization failure                              | fork only; not offered upstream                                                                                                                                                                                                                  |
| [`plugin-provider-extends`](#plugin-provider-extends)         | a custom provider can extend a plugin provider                                                | fork only; not offered upstream                                                                                                                                                                                                                  |
| [`provider-system-prompt-file`](#provider-system-prompt-file) | a plugin provider entry can name a file-backed system prompt                                  | fork only; not offered upstream                                                                                                                                                                                                                  |
| [`archive-guard`](#archive-guard)                             | an agent cannot archive another agent, or its workspace, over live work                       | fork only; not offered upstream                                                                                                                                                                                                                  |

Eight patches; _Sync procedure_ holds the marker manifest.

## Where the tests live

A patch's tests sit in a fork-only `.airoom.test.ts` file where upstream owns the file beside the
code, so the upstream file stays upstream's and never conflicts on merge. The other patches
extend upstream's own suites, beside the cases they change. Each section's _Tests_ names its
files and rows; the `vt` list under _Sync procedure_ runs them. Every patch test fails under at
least one mutant of its patch's lines, and together they kill every such mutant an earlier,
larger set of tests killed. Each fork guard listed next fails instead under a mutant of the
upstream behaviour it guards.

Four fork tests or groups guard upstream behaviour this fork depends on and no upstream test
guards. Each leaves when upstream adds an equivalent.

- `schedule/service.test.ts`, `refuses a manual run while a scheduled claim is in flight`:
  the reservation of a schedule before its claim. With the reservation moved after the claim,
  no other test fails.
- `create-agent/create.airoom.test.ts`, its two rows: the create path registers its durable
  subscription before the first prompt's dispatch, so a fast first turn is not missed, and
  removes it when that prompt fails.
- `mcp-server.test.ts`, `excludes an archived agent that is also live from list_agents`: an
  archived agent resumed into memory for a history read stays out of a default
  `list_agents`, which lists through `AgentDirectory.list`; the guard fails when the
  directory's final archive filter is gone. Its fixture offers the archived record through
  `listActive`. Upstream's `archive-discovery.e2e.test.ts` covers the case outside `test:integration`.
- `mcp-server.test.ts`, `an agent's slash command to a closed agent runs out of band after the
agent loads, and starts no turn`: an urgent command to a closed agent that is not archived
  loads it and runs out of band; #10611's rows send to archived agents only.

Upstream CI does not run `daemon-restart-resume.e2e.test.ts` or the `workspace-archive*` end-to-end
suites (the server's `test:integration` list does not name them), so a sync runs them by hand. A
sync also runs two that list does name: `connected-hosts/hosts.e2e.test.ts`, which carries fork
rows, and `agent-mcp.e2e.test.ts`, whose offline cases guard the agent MCP route.

## codex-foreground-release

- **What:** the Codex session's single `activeForegroundTurnId` slot
  (`providers/codex-app-server-agent.ts`, with `agent-manager.ts`, `agent-sdk-types.ts` and
  `provider-registry.ts`) is released on every path that ends a foreground turn, and every release
  wakes the `startTurn` waiters through `flushForegroundTurnClearWaiters`. Two kinds of release
  exist. The keyed `releaseForegroundTurn(turnId)` clears the slot only for the turn that owns it,
  so a stale id leaves a newer owner alone; it flushes the waiters and resolves the pending turn
  identification, and dispose and force-cancel go through it. The direct clears set the slot to
  null and flush the waiters in place: `clearForegroundTurn` (a turn's end),
  `handleUnexpectedTermination`, the `catch` of `startTurn` (a failed `turn/start` or a cancelled
  start) and `close()`. A sync keeps the flush at every one of them. Every release, keyed or
  direct, also empties `pendingSubmissions`, upstream's match of a user-message echo to the prompt
  that caused it (#13571): a prompt left there would be matched to a later turn's echo. The fixes:
  - **Teardown wait:** `startTurn` waits up to `FOREGROUND_TEARDOWN_WAIT_MS` (10 s) for a held slot
    to clear before refusing. A replace reaches `startTurn` milliseconds before the interrupted
    turn's teardown clears the slot, because the manager's force-cancel settles its run record
    first. A waiter that times out removes itself.
  - **Dispose:** `disposeClient()` emits `turn_failed` and releases the slot. A failed reconnect
    disposes the client, and a slot held past that refuses every later `startTurn`.
  - **Force-cancel:** `forceSettleTimedOutRun` in `agent-manager.ts` calls the session's optional
    `releaseForegroundTurn(runTurnId)` after its force-cancel and before awaiting settlement,
    because the force-cancel settles only the manager's record; its log names `agent.id`. The
    registry facade forwards the method: `wrapSessionProvider` enumerates the session surface by
    hand, so a method it does not forward never runs.
- **Interrupt is upstream's:** #12505 captures the accepted turn id (`acceptedTurnId`), sends
  `turnId: ""` while a turn starts and escalates a second Stop to ending the app-server process.
  The patch carries no interrupt code; keep upstream's interrupt settlement, retry and process
  cleanup as they are.
- **One section:** the remaining fixes retire together. Dispose and force-cancel release through
  `releaseForegroundTurn` and the direct clears flush on their own; both wake the waiters the
  teardown wait adds. Without the wait the flushes wake nothing; without the releases the wait
  times out against a turn that never ends.
- **Overlapping starts:** #9931's pending-start handshake (`pendingForegroundStart`) makes an
  `interrupt()` that arrives while `startTurn` is still preparing mark the start cancelled and
  wait for it. The teardown wait tracks `activeForegroundTurnId` only, so a second start that
  overlaps one in flight still refuses, as upstream's does.
- **Retire when:** upstream's Codex session releases its foreground slot on a forced cancel and a
  disposed client, and a replace waits for the teardown, so that the rows below pass on stock.
  Issue [#3256](https://github.com/getpaseo/paseo/issues/3256) and PR
  [#4041](https://github.com/getpaseo/paseo/pull/4041) closed through #11152, which fixes ACP only.
- **Tests:** `codex-app-server-agent.test.ts`, describe `Codex foreground teardown wait (replace
path)` (each way the slot clears wakes a queued `startTurn`; a never-ending turn is refused with
  no waiter kept; a refused `turn/start` frees it), `releases the foreground slot when the client
is disposed` and `releases only the foreground turn that owns the slot` (the keyed release on
  the public method, a stale id included); `agent-manager.test.ts`, `cancelAgentRun force-cancel
releases the session's foreground slot`; and `provider-registry-wrap.test.ts`, `forwards every
optional AgentSession method`.

## agent-send-interrupt

- **What:** an agent's send that names no `activeTurnBehavior` interrupts the recipient's running
  turn. Upstream (#10483) gives an agent sender three behaviours, `queue`, `steer` and
  `interrupt`, and since v0.19.1 (#11915) defaults an omitted one to `steer`, which joins the
  running turn, or waits for it to end when the provider cannot steer. The
  patch fills `interrupt` for an omitted value at the three places an agent's send is decided,
  each with nullish fallback, so an explicit value passes through:
  - MCP `send_agent_prompt` on an agent-scoped server (`tools/paseo-tools.ts`): the agent
    enqueue passes `activeTurnBehavior ?? "interrupt"`, and the agent schema's text and the
    tool summary say so;
  - `paseo send` with `PASEO_AGENT_ID` set (`cli/src/commands/agent/send.ts`), which sends
    `interrupt` explicitly; a person's omitted send stays unset;
  - MCP `send_agent_prompt` with a `serverId` naming another host
    (`host-operations/index.ts`), which fills `interrupt` for an identified caller. That call
    is routed before the local handler, so the local default never reaches it.

  An archived recipient gets the same `interrupt`: the receiving daemon's out-of-band offer
  declines an archived recipient (#10611, from v0.17.4), and dispatch unarchives it and starts
  its turn.

- **Why:** a correction that waits for the turn to end can arrive after the work it corrects,
  and a steered one can be ignored by a turn that goes on to finish its original task. Upstream's
  `steer` default has both: it waits on a provider that cannot steer, and a Claude steer queued in
  the live query can run only after the turn it was meant to change (#11872).
- **Where the default is decided:** at each sender. The daemon's own default for an omitted
  agent behaviour (`session.ts`'s `agentSenderBehavior`) stays upstream's, `steer`.
- **What it leaves alone:** sends the daemon makes itself (finish notices enqueue as `steer` since
  #11915, change-request updates as `queue`); top-level sends (the app, the Hub, voice), which
  default to `interrupt` upstream already; raw RPC sends that carry `sourceAgentId`, which keep the
  daemon's `steer`; and the compatibility mapping that reads an older client's `steer` as
  `queue`. `session.ts`'s message-id fingerprint takes the wire value, so the fork CLI's send
  fingerprints as `interrupt`.
- **What a sender sees:** an unflagged send to a running agent replaces its turn at once, after
  any messages the sender queued before it, in the same prompt. `queue` waits for the turn to
  end; `steer` joins a turn whose provider can take it and otherwise waits for it to end, and a steer
  the provider has not read is lost if the turn ends first. The receipt reports admission; the
  recipient's later output is what shows it acted.
- **Known limits:** an upstream `paseo` CLI on a seat's `PATH` does not interrupt: a v0.17.2 or
  later CLI sends no field, which the daemon reads as `steer`, and an older one sends `steer`,
  which the daemon reads as `queue`. An
  unflagged send to a compacting Claude seat interrupts, and Claude's interrupt cancels the
  compaction; upstream's `steer` would have waited for it.
- **Rollout requirement:** a connected destination daemon must be at v0.17.4 or later, the
  first tag carrying #10611 (`git tag --contains 309a44c48`). The `serverId` route sends an
  agent's omitted behaviour as an explicit `interrupt`, and an older destination (stock
  v0.17.3, issue [#10598](https://github.com/getpaseo/paseo/issues/10598)) acknowledges an
  urgent send to an archived agent and never starts its turn.
- **Tests:** the agent-scoped rows of upstream's `send_agent_prompt` behaviour matrix in
  `mcp-server.test.ts` (the two omitted rows expect an applied interrupt and a new turn); the
  same file's idle-guidance row, which asks for upstream's `steer` by name (its queued-dispatch
  acknowledgement fixture asks for `queue` itself since #11915); the remote table in
  `host-operations/index.airoom.test.ts` (omitted, each explicit value, the source identities,
  and a person's omitted send unset); and the CLI's `send.airoom.test.ts` through
  `createCli().parseAsync` (omitted agent send, each explicit value, a person's omitted send
  unset); its describe allows 30 s, because its first `parseAsync` loads the CLI cold. Top-level
  `queue` sends go through the enqueue since #12431, where the agent fill never applies. An
  omitted send to an archived agent is the omitted row of `mcp-server.test.ts`'
  `an agent-scoped $behavior send to an archived agent unarchives it and starts its turn`, and
  the remote route's three rows are `hosts.e2e.test.ts`' `remote %s agent send to an archived
agent starts its turn`, both kept from the retired `archived-out-of-band-declines`.
  `daemon-e2e/agent-message-behaviors.test.ts` stays upstream's and checks the scope: a raw
  RPC omission takes the daemon's `steer`. The two queue rows of `daemon-restart-resume.e2e.test.ts` (`a queued
  agent message survives a restart and runs before its finish notice` and `Stop holds the queue
  and its finish notice across a restart until the next prompt`) ask for `queue` explicitly.
- **Texts:** `skills/paseo/SKILL.md`, `docs/agent-lifecycle.md` and `docs/glossary.md` state the
  fork's default.

## interrupted-turn-tasks

- **What:** after the provider interrupts a Claude turn, it stops each shell command that turn
  started and that has not ended, by task id, with `Query.stopTask` (`providers/claude/agent.ts`).
  It stops no other turn's command.
- **Why:** upstream passes `perTaskStopAffordance: true` so an interrupt spares background
  subagents, and the interrupted turn's `run_in_background` commands are spared with them.
- **Attribution:** `task_started` carries a `task_id` and `task_type: local_bash` for every
  Bash call. The provider keeps one record per Claude turn: the turn's `system/init` opens it
  and its `result` lets it go; a `task_notification` removes an ended task. A task the
  interrupted turn announces after the stops were sent is stopped as it arrives. A command a
  subagent ran belongs to the subagent.
- **An interrupt sent between turns:** Claude can open the turn for a prompt it had already
  dequeued after the interrupt was sent. The interrupt waits for the turn of the prompts it was
  for, and the CLI's `command_lifecycle {command_uuid, state: started}` frame, which names the
  prompt a turn takes, tells that turn from the next prompt's. A turn that took another
  prompt, an interrupted prompt that ends, or a turn that closes first ends the wait. A turn
  whose prompt is not named yet is taken only while no newer prompt is waiting. The prompts are
  read from the keys of upstream's `unstartedMessages`, a map of prompts and steers, so a queued
  steer counts as one.
- **Bounds:** the stops are sent after `query.interrupt()` settles or times out, and nothing
  awaits them; each times out after 3 s. Each outcome is logged
  (`provider.claude.interrupt.task_stopped`, `provider.claude.interrupt.task_stop_failed`).
- **Known limit:** a CLI that sends no `command_lifecycle` frame leaves the commands of a turn
  that opens after the interrupt, while the next prompt waits, running. Archive and reload
  close the Claude CLI, which ends every command of the session.
- **Retire when:** Claude Code ends an interrupted turn's background commands while sparing
  background subagents, or upstream stops passing `perTaskStopAffordance`.
- **Tests:** `providers/claude/agent.interrupted-turn-tasks.airoom.test.ts` drives a real
  `ClaudeAgentSession` against a scripted SDK query.

## compact-reserves-turn

- **What:** an out-of-band command whose handler says `startsTurn` counts as a run from the
  moment the manager accepts it (`tryRunOutOfBand` in `agent-manager.ts`), and Codex's `/compact`
  says it (`providers/codex-app-server-agent.ts`). The manager tracks an autonomous run with no
  turn id and marks the agent `running` before the caller hears of the acceptance. Codex's
  handler resolves only once Codex announced a root turn (`turn/started`, or `turn/completed`
  for one never announced), or the compaction failed to start, or after
  `COMPACT_TURN_ANNOUNCEMENT_WAIT_MS` (10 s). The optional `startsTurn` sits on the handler type
  in `agent-sdk-types.ts`; `wrapSessionProvider` forwards the handler object as it is.
- **Why:** a caller sends a Codex agent messages as `queue`, then `/compact` as `interrupt`.
  Delivery runs the command out of band and then offers the waiting batch idle-only. Codex runs
  a compaction as a turn and refuses a `turn/start` during it (`activeTurnNotSteerable`, turn
  kind `compact`), but announces that turn only after answering `thread/compact/start`, so
  upstream's manager reads the agent idle in between and starts the batch into the refusal.
  The queued start wait (#11424) turns the refusal into `AgentTurnStartRejectedError` (`waitForQueuedRunStart` in
  `agent-prompt.ts`), and `deliver` hands the batch back and holds the queue for the recipient's
  next prompt: nothing is lost, but nothing arrives once the compaction ends, and the caller that
  queued the batch is not told. It hits a closed agent, which the command loads, and an idle open
  one alike.
- **Why not reclassify the refusal:** a provider error thrown from `startTurn` does not reach
  `deliver` as itself. `ForegroundPromptStart` rejects the dispatch's `started` with a new
  `Error` carrying only the message (`agent-run-state.ts`), which the queued start wait reads as a
  refused start, not as a busy recipient. The manager also records the prompt rejected and a
  failed turn on the way. The reservation keeps the batch from being started at all.
- **The wake-up:** none of the patch's own on the success path. The announced turn takes over
  the reserved run (`trackAutonomousRun` returns it), and the turn's end settles it and emits
  the agent's idle state, as for any turn an agent starts on its own. Delivery's `subscribe`
  hears that state, and its 2 s retry polls while the batch waits. When no turn was announced,
  the handler's end releases the reservation after draining the session's events and emits
  the idle state itself.
- **Known limits:** a Codex that announces nothing within 10 s is read idle again, and a batch
  started before the late announcement is refused and held for the next prompt, as upstream. Codex's handler holds
  the agent's foreground lane while it waits, so a Stop sent during the wait runs after it, at
  most 10 s later. No reservation is taken when the agent already has a run: the batch waits
  for that run. Only Codex's `/compact` sets `startsTurn`; pi's and omp's out-of-band commands
  are unchanged.
- **Tests:** `providers/codex-app-server-agent.test.ts`, `agent messages queued behind an
out-of-band Codex compaction`: the real Codex session against the fake app-server, through
  `AgentManager` and the test delivery wiring (`test-utils/agent-messages.ts`). The fake
  refuses `turn/start` while compacting and announces the compaction's turn 50 ms after
  answering. Two rows, a closed and an idle open agent, send two `queue` messages and an
  `interrupt` `/compact`, and assert both kept while it runs, then one `turn/start` carrying
  both in order after it ends. A third row has Codex refuse the compaction and asserts the
  batch delivered once.
- **Retire when:** upstream delivers a waiting batch that a running compaction refused once the
  compaction ends: it counts the compaction as a run from the command's acceptance, or retries a
  `turn/start` the compaction refused once the compaction ends. Holding the batch for the next
  prompt (#11424, v0.19.0) is not that. Issue
  [#11278](https://github.com/getpaseo/paseo/issues/11278) asks for it; it is open, labelled p1
  and needs-maintainer. The bot reproduced the loss on v0.18.1 and on `main` only when it delayed
  Codex's turn notifications by 1.5 s; with normal timing on `main`, compaction finished and both
  messages arrived. It leaves open how Paseo tracks an accepted compaction before Codex announces
  its turn, and what Stop does in that interval.

## plugin-acp-startup-stderr

A command-backed ACP child that fails `initialize` makes the start fail with
`ACP provider <id> failed to initialize (<exit code or signal>): <original message>`, followed by
the child's trailing stderr. The parenthesis appears only when the child closed on its own before
cleanup began: a live child that answered `initialize` with an error is killed by Paseo's cleanup,
and that kill is not its status. The tail is unfiltered and capped at 16 KiB, with
`[stderr truncated]` before it when the cap cut it. The original error stays as `cause`, and an
agent's JSON-RPC `code` and `data` stay on the error itself, where `toProviderError` reads them. Without the patch a launcher's refusal
reached the opener only as `ACP connection closed`, because the runtime discarded stderr. ENOENT,
the startup timeout, caller cancellation (which still wins over a transport close),
connector-only transports and post-start failures keep upstream's behaviour.

`AcpStartupDiagnostics` in `acp-internal/connection.ts` owns it: stderr drains for the child's
whole life and is retained only until `initialize` settles. On failure the runtime waits up to
one second (never past the startup deadline) for an exiting child to close, so its last stderr
arrives; a live child that answered `initialize` with an error is closed by the existing cleanup
after that second. `AcpRuntime` is exported so the cancellation row can observe the abort
reason before the public request layer drops a cancelled error.

Carry it through a sync by keeping that order: drain, close, then cancellation, then the enriched
error. Coverage: `packages/plugin/src/server/acp.airoom.test.ts`, with the cap bracketed at
16,384 and 16,385 bytes; `acp.test.ts` runs unchanged.

Retire when upstream attaches startup stderr to initialization failures and these tests pass
without the patch.

## plugin-provider-extends

A custom provider in `agents.providers` may `extends:` a registered plugin provider, such as
`antigravity`, as it may a built-in. The derivative keeps its own id, label, command, env, models
and enabled state; the plugin's registration serves it, so its turn handling, persistence and
transformers are the plugin's. Upstream accepted only built-ins and `acp` as bases
(`provider-config.ts`), and its registry built a derivative from a built-in factory, so a plugin
could be configured only by overriding its own entry, one entry per plugin. The room needs two
gated entries on Antigravity's turn handling, a Reader and a Worker.

The schema accepts any provider-id-shaped base, and the registry decides the rest:

- **Bases are direct.** A base is a built-in or a registered plugin. Self-reference and a base
  that itself extends something are refused at registry construction, whatever the config
  order (`assertDirectBases` in `provider-registry.ts`). A plugin that sets
  `requiresConfiguration` and has no entry of its own stays unlisted, as upstream leaves it, but
  still serves as a base: a derivative is its configuration (`unlistedBases`).
- **A missing base waits.** The registry is first built before plugins register, so a derivative
  whose base is not registered is left out, not refused. After `settlePluginProviders`, each
  unresolved (derivative, base) pair logs `Provider extends no registered provider` once; the
  pair rearms when it resolves or its config changes or goes. A removed or disabled plugin is a
  missing base.
- **Each derivative gets its own client.** `ResolvedProvider.createRegisteredClient` keeps the
  plugin's uncaptured factory, and the derivative calls it with its merged runtime settings, so
  it launches with its own command and env. The factory stays out of `configuration`, the
  equality that decides whether a reload rebuilds a client.
- **Replacement stages before it retires.** `PluginAgentClientRegistry.prepare` builds a
  candidate without touching the installed runtimes; `replacePluginProviders` builds the
  registry, the generation and the clients from it, and only then commits, which retires the
  replaced runtimes. A rejected candidate is discarded and the installed registration keeps
  serving. A derivative counts as changed when its base's registration changed, so it is
  retired and rebuilt with the plugin; a provider whose own override extends something is not
  backed by a same-id plugin it shadows.
- **Usage stays the plugin's.** A derivative's usage environment reports the plugin id with the
  derivative's own launch; `wrapSessionProvider` is unchanged, so built-in derivatives keep
  their attribution too.

Carry it through a sync by keeping those five rules. Coverage:
`packages/server/src/server/agent/plugin-provider-extends.airoom.test.ts` drives the snapshot
manager with a fake plugin; `persisted-config.test.ts` (an unregistered plugin base parses) and
`provider-snapshot-manager.test.ts` (a self-reference stands in for the unknown base that no
longer fails preparation) are adapted in place.

Retire when upstream lets a custom provider extend a registered plugin with these rules and
these tests pass without the patch.

## provider-system-prompt-file

Plugin provider entries accept an absolute `systemPromptFile`. The ACP adapter
reads it after each session's launcher initializes, before the session/new or
session/load request. Its complete UTF-8 body follows the agent, daemon and
plugin prompts through the existing system-prompt transport. Missing, unreadable
or whitespace-only files refuse the session and close its launcher. Reads are
per open, including resume and replay; an established session keeps its prompt
until another open. Derivatives inherit the base path unless they name their
own. Built-in providers do not consume this plugin input.

Carry the config schema, regenerated published JSON schema, runtime-setting
merge, session-config path and ACP read together. Regenerate with
`npm run generate:config-schema --workspace=@getpaseo/server`.
Coverage: the prompt-file rows in `plugin-provider.test.ts` and
`packages/plugin/src/server/acp.airoom.test.ts`, using the isolated runner below.
Retire when upstream supplies file-backed per-provider prompts with these
failure and refresh semantics and the row passes without this patch.

## archive-guard

An agent's `archive_agent` and `archive_workspace` refuse to lose live work. The guard applies
only to a catalog with a `callerAgentId`, MCP and native tools alike; the top-level catalog, the
websocket requests (the app, `paseo archive`, `paseo workspace archive`) and the daemon's own
archives are unguarded. A refusal is a tool error naming every reason that holds, and changes
nothing. There is no bypass flag: `force` skips upstream's archive checks, never the guard.

- **`archive_agent`** (`AgentManager.archiveAgentGuarded`) refuses when the target is running a turn
  or initializing, has a pending permission, a queued message (`AgentMessageDelivery.hasPending`; a
  `held` inbox does not count), provider background work other than the daemon's own items, a
  pending wakeup with no such work (`hasPendingWakeup`: a queued steer, an undelivered task
  notification, a one-shot wakeup), a running provider subagent, or an unarchived non-internal child
  in any workspace; or when its activity revision is not the one the caller's last
  `get_agent_activity` of it recorded. The revision is the timeline head `epoch:seq:retirementCount`
  (`none` without history), so a commit, a rewind and an epoch change all count.
  `get_agent_activity` reads it after `loadAgentHistory` and before the timeline fetch, so a commit
  during the read counts and a history imported by the load does not. Reads are kept in memory per
  caller and target: a restart forgets them, and the guard refuses until the caller reads again.
- **The lane.** The check and the archive run in one entry of the target's lifecycle lane that
  registers nothing for coalescing. Live work reaches a live agent without the lane (messages,
  provider events, a stream), so for a live target the turn, permission, queue, background-work and
  wakeup checks run inside the runtime close, after its session-event drain and with no await before
  the session's close; the record is archived after the close. An unguarded archive never takes its
  refusal and it never takes an unguarded archive's result; queued behind an archive it finds the
  target archived and answers as before. A prompt that waits on the lane reads the record after the
  wait (`sendPreparedPromptToAgent` and `streamAfterRuntimeCollection`, each also after its load):
  an archived agent takes the archived-agent path (unarchive, or decline) or the prompt is refused,
  never loaded and run.
- **Subscribers** hear a guarded archive as they hear upstream's: it names the caller as the actor,
  who gets no notice of its own act, passes the state captured before the close, and holds the
  target's subscription events from the close to the end. The hold drops those events, so it begins
  only once no refusal is left.
- **The target** is the id `archive_agent` resolves from a prefix before the guard runs. Upstream's
  `waitingOn` count is not a refusal reason: the background work in it is named already, and an
  agent the target awaits outlives the archive.
- **`archive_workspace`** (`archive` in `workspace-archive/index.ts` with `guarded`) refuses while any non-internal agent of
  the workspace is unarchived, the caller included, naming each. It runs inside the checkout gate
  and never joins another caller's archive. It holds the workspace's admissions from before the
  check to the end of the archive: agent creation or session import into the workspace and unarchive
  of one of its agents meet the hold and are refused, and the hold first waits for admissions under
  way. Under the guard a failed agent list or agent archive throws instead of logging and
  continuing. Internal agents neither count nor survive.
- **Upstream's checks** run after the guard passes, inside the same hold. Without `force` an archive
  that would dispose of a worktree with uncommitted or untracked changes changes nothing and answers
  `isError` with `blocked: true` and the warnings; with `force` it archives the workspace and removes
  the directory. The guard's refusal is a thrown tool error, so a caller tells the two apart.

Carry it through a sync by keeping those rules where upstream's archive, prompt-admission and
create paths now live. Coverage: `agent/tools/paseo-tools.archive-guard.airoom.test.ts` drives a
real `AgentManager` and storage through the tool catalog, and a test daemon through its agent
and top-level MCP routes, over the owner socket, and the websocket; `mcp-server.test.ts`'s
manager stub gains `waitForAgentClose` (marked), and upstream's prefix case there reads the target
before its agent-scoped archive (marked).

Retire when upstream guards agent-scoped archives against live work with these rules and these
tests pass without the patch.

## Sync procedure

Derive the patch-owned files, check what upstream changed in them, dry-run the merge, then
merge and verify. The order is the safeguard: every check runs against the merge tree before
there is anything to undo.

```bash
git fetch upstream --tags

# UPSTREAM_OID is the one value this procedure does not derive. Read the target once,
# review that commit, then paste the literal: everything below consumes the variable
# and never re-reads the ref, so the commit checked is the commit merged.
#
#     git rev-parse upstream/main                  # a main commit, or
#     git rev-parse 'refs/tags/v0.14.0^{commit}'   # a release tag; then also
#     UPSTREAM_TAG=refs/tags/v0.14.0
#     UPSTREAM_OID=<the 40-char OID>               # a pasted literal, not a substitution
#
[ -n "${UPSTREAM_OID:-}" ] && [ ${#UPSTREAM_OID} -eq 40 ] || {
  echo "set UPSTREAM_OID to a literal 40-char OID you have reviewed"; exit 1; }

# upstream_gate MAIN_OID UPSTREAM_OID [TAG_REF]: status 0 admits UPSTREAM_OID as a sync
# target; any other status refuses it, with the reason on stdout. TAG_REF is the full
# ref of the release tag, e.g. refs/tags/v0.14.0.
upstream_gate() {
  local main=$1 target=$2 tag=${3:-} base sign oid path
  if git merge-base --is-ancestor "$target" "$main"; then
    echo "ADMIT $target: an ancestor of upstream/main"; return 0
  fi
  [ -n "$tag" ] || { echo "REFUSE $target: not on upstream/main and no tag named"; return 1; }
  [ "$(git rev-parse --verify -q "$tag^{commit}")" = "$target" ] || {
    echo "REFUSE $target: tag $tag does not peel to it"; return 1; }
  base=$(git merge-base "$target" "$main") || { echo "REFUSE $target: no base on upstream/main"; return 1; }
  [ -z "$(git rev-list --merges "$base..$target")" ] || {
    echo "REFUSE $target: $base..$target holds a merge commit"; return 1; }
  while read -r sign oid; do
    [ "$sign" = + ] || continue
    case "$oid" in
      # Tag-only commits read against their main counterparts (the fork PR records each read):
      # full OIDs, so a rewritten commit is refused again.
      # v0.21.5: #13332's backport (main 96fcd934d), #13427's (main c27ea5dde), and its
      # createPaseoMcpServer helper (on main inside #11988).
      d1ceeb55b1e5334bcbb14550a395a3068e38fbbb) continue ;;
      ec1ff591c0d16fb11191b6d924c9d63f8a995945) continue ;;
      fb194e60e690ee8589c6c6fe316b362b5ae78307) continue ;;
      # v0.22.3: #14294's backport (main 7e46759ae), #13973's (main 91f68fa49, docs and website
      # only) and #14389's three (main 5bad6a684).
      e16a813d4c1fd12a09479b5d5a9fa0579ffd0307) continue ;;
      bce5d1d0bfd5dfe960b5cc2e7de38c58fb6331b7) continue ;;
      33533e9c630607a69cb032cca8e75fc890ab76e4) continue ;;
      2556f4efade5420ff9ea73cdbfd7c24df074bf29) continue ;;
      7f600b5b30fed843cf1f2f5666a920b4eaf47c4b) continue ;;
    esac
    while IFS= read -r -d '' path; do
      case "$path" in
        # Release metadata: literal paths, no wildcards, so adding one takes an edit.
        CHANGELOG.md | CHANGELOG.zh-CN.md | package-lock.json | package.json | plugins/package.json) ;;
        fastlane/metadata/android/en-US/changelogs/140001.txt) ;;
        fastlane/metadata/android/en-US/changelogs/140002.txt) ;;
        fastlane/metadata/android/en-US/changelogs/140003.txt) ;;
        fastlane/metadata/android/en-US/changelogs/140004.txt) ;;
        # Added for v0.15.0: the Nix package's fixed-output dependency hash (read by nothing in
        # the npm build) and the four Android changelogs of the 0.15.0 cut.
        nix/npm-deps.hash) ;;
        fastlane/metadata/android/en-US/changelogs/150001.txt) ;;
        fastlane/metadata/android/en-US/changelogs/150002.txt) ;;
        fastlane/metadata/android/en-US/changelogs/150003.txt) ;;
        fastlane/metadata/android/en-US/changelogs/150004.txt) ;;
        # Added for v0.17.3: the four Android changelogs of the 0.17.3 cut. v0.17.1's and
        # v0.17.2's reached main, so their commits are patch-equivalent there.
        fastlane/metadata/android/en-US/changelogs/170031.txt) ;;
        fastlane/metadata/android/en-US/changelogs/170032.txt) ;;
        fastlane/metadata/android/en-US/changelogs/170033.txt) ;;
        fastlane/metadata/android/en-US/changelogs/170034.txt) ;;
        # Added for v0.18.1: the four Android changelogs of the 0.18.1 cut, and the new workspace
        # the cut adds to the version pins.
        fastlane/metadata/android/en-US/changelogs/180011.txt) ;;
        fastlane/metadata/android/en-US/changelogs/180012.txt) ;;
        fastlane/metadata/android/en-US/changelogs/180013.txt) ;;
        fastlane/metadata/android/en-US/changelogs/180014.txt) ;;
        # Added for v0.19.0: the four Android changelogs of the 0.19.0 cut.
        fastlane/metadata/android/en-US/changelogs/190001.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190002.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190003.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190004.txt) ;;
        # Added for v0.19.1: the four Android changelogs of the 0.19.1 cut.
        fastlane/metadata/android/en-US/changelogs/190011.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190012.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190013.txt) ;;
        fastlane/metadata/android/en-US/changelogs/190014.txt) ;;
        # Added for v0.21.3: the four Android changelogs of the 0.21.3 cut.
        fastlane/metadata/android/en-US/changelogs/210031.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210032.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210033.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210034.txt) ;;
        # Added for v0.21.5: the Android changelogs of the 0.21.4 and 0.21.5 cuts.
        fastlane/metadata/android/en-US/changelogs/210041.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210042.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210043.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210044.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210051.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210052.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210053.txt) ;;
        fastlane/metadata/android/en-US/changelogs/210054.txt) ;;
        # Added for v0.22.3: the Android changelogs of the 0.22.1, 0.22.2 and 0.22.3 cuts.
        fastlane/metadata/android/en-US/changelogs/220011.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220012.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220013.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220014.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220021.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220022.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220023.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220024.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220031.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220032.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220033.txt) ;;
        fastlane/metadata/android/en-US/changelogs/220034.txt) ;;
        packages/react-native-enriched-markdown/package.json) ;;
        packages/app/package.json | packages/cli/package.json | packages/client/package.json) ;;
        packages/desktop/package.json | packages/expo-two-way-audio/package.json) ;;
        packages/highlight/package.json | packages/plugin/package.json) ;;
        packages/protocol/package.json | packages/relay/package.json) ;;
        packages/server/package.json | packages/website/package.json) ;;
        # CI workflows: nothing here ships in the daemon build.
        .github/workflows/*) ;;
        *) echo "REFUSE $target: $oid touches $path"; return 1 ;;
      esac
    done < <(git diff-tree --no-commit-id --name-only -z -r "$oid")
  done < <(git cherry "$main" "$target" "$base")
  echo "ADMIT $target: release delta over $base"
}

upstream_gate "$(git rev-parse upstream/main)" "$UPSTREAM_OID" "${UPSTREAM_TAG:-}" || exit 1

BASE=$(git merge-base HEAD "$UPSTREAM_OID")

# PREVIOUS_TARGET is the pinned target of the previous sync, named under "Current upstream
# sync" (v0.22.3 for the next one). Set A diffs from it, not from BASE: a tag cut from another
# release branch than the last target makes BASE older than that target, and the diff then
# carries the previous release branch's own commits, files no patch owns.
PREVIOUS_TARGET=065d94f59e1d684b2290a5cd95860081164ada4e

# Set A: the files the fork changed, which is exactly what the patches own.
git diff --name-only "$PREVIOUS_TARGET" HEAD -- packages/ | sort > /tmp/set-a.txt
# Set B: the subset an upstream diff can touch (fork-only test files cannot).
grep -v '\.airoom\.test\.ts$' /tmp/set-a.txt > /tmp/set-b.txt
git diff --name-only "$BASE" "$UPSTREAM_OID" -- $(cat /tmp/set-b.txt)

# Patched files with nothing to grep for, which only the diff above can see:
git grep -l 'AIROOM-PATCH' HEAD -- packages/ | sed 's|^[^:]*:||' | sort > /tmp/marked.txt
comm -23 /tmp/set-a.txt /tmp/marked.txt
```

The gate admits a `main` commit, or a release tag whose own commits are cherry-picks of `main`
or release bookkeeping: upstream cuts a tag from `main` plus cherry-picks and release commits, so
a tag is often not an ancestor of `main`. The release-metadata list is literal paths, so a new
Android changelog or workspace `package.json` is an edit to the gate. The list admits a path, not
its content: read each `+` commit's diff before the merge, and record that read in the fork PR. A
release cut changes only `version` and the `@getpaseo/*` pins; a changelog commit changes only
release notes. A later `main` that rewrites a cherry-pick's patch turns that commit `+`, and it is
refused unless its paths are on the list.

A sync merges its target into the previous sync commit, whether the base was a tag or a `main`
commit, as any merge: cherry-picks are not replayed and no base is recreated. Cherry-equivalence
does not make that merge clean: a tag's release files and backports conflict with `main`'s own
copies, no patch involved. A conflict in a file outside Set B below is upstream's: take the later
target's side.

Empty output from the diff means upstream changed no patch-owned file. Otherwise read
`git log "$BASE".."$UPSTREAM_OID" -- <file>` for each: a patch may have landed, been
redesigned, or lost its insertion point.

```bash
# Dry run: the whole merge in the object store. On a clean merge this prints the
# tree OID and exits 0; on conflict the lines after the OID name the paths.
out=$(git merge-tree --write-tree --name-only HEAD "$UPSTREAM_OID"); rc=$?
T=$(printf '%s\n' "$out" | head -1)
[ $rc -eq 0 ] || { echo "CONFLICTS:"; printf '%s\n' "$out" | tail -n +2; }

# Marker gate against the merged tree (-h is git grep's --no-filename).
git grep -oh "AIROOM-PATCH([a-z-]*)" "$T" -- packages/ | sort | uniq -c | sort -rn
```

The marker manifest on this branch, which the gate must reproduce unless a patch changed:

```
 49 plugin-provider-extends
 41 archive-guard
 24 codex-foreground-release
 16 provider-system-prompt-file
 16 interrupted-turn-tasks
 14 compact-reserves-turn
 10 agent-send-interrupt
  9 plugin-acp-startup-stderr
```

179 sites under 8 names.

Then merge and verify:

```bash
git merge "$UPSTREAM_OID"     # the pinned OID, not the ref

# --ignore-scripts keeps a just-merged upstream from running install scripts, but
# the repo's own postinstall applies the dependency patches under patches/, which
# the app typechecks against; run it through npm so node_modules/.bin is on PATH.
# npm 12 refuses remote tarballs by default; --allow-remote admits what the lockfile pins by
# hash, so read the lockfile's `resolved` URLs outside registry.npmjs.org first (zod-aot is one).
npm ci --ignore-scripts --allow-remote=all
npm run postinstall

# Build before typechecking: with scripts skipped, every cross-package declaration
# is whatever dist held, and a merge that adds a protocol module leaves the server
# importing a file no dist has.
npm run build:server
npm run typecheck             # the whole workspace: the app and desktop break too

# Every test run goes through vt, which refuses a call that names no existing test
# file (vitest reads a stray argument as a filter and runs the whole workspace) and
# gives each run scratch homes, so no run reaches the live ~/.paseo, Claude history,
# tmpfs or local speech models. Never call vitest any other way here. The binary is the root's
# (no workspace installs its own); the config is the current directory's.
vt() {
  local a f=0
  for a in "$@"; do
    case "$a" in
      --) echo "vt: refused: a bare --"; return 64 ;;
      -*) ;;
      *.test.ts) [ -f "$a" ] || { echo "vt: refused: no file $a"; return 64; }; f=1 ;;
      *) echo "vt: refused: $a is not a test file"; return 64 ;;
    esac
  done
  [ "$f" = 1 ] || { echo "vt: refused: no test file named"; return 64; }
  local scratch; scratch=$(mktemp -d ~/.cache/paseo-sync-test.XXXXXX) || return 70
  mkdir -p "$scratch"/{paseo-home,claude,tmp,home,local-models}
  env -u PASEO_AGENT_ID -u PASEO_AGENT_CWD \
    PASEO_HOME="$scratch/paseo-home" CLAUDE_CONFIG_DIR="$scratch/claude" \
    TMPDIR="$scratch/tmp" HOME="$scratch/home" PASEO_LOCAL_MODELS_DIR="$scratch/local-models" \
    "$(git rev-parse --show-toplevel)/node_modules/.bin/vitest" run "$@"
}

# Plugin startup diagnostics, through the root config.
vt packages/plugin/src/server/acp.airoom.test.ts --maxWorkers=2
vt packages/plugin/src/server/acp.test.ts --maxWorkers=2

# Server files run from packages/server, under the server's own vitest config (globals,
# its setup env, a 30 s test timeout), as its npm test scripts do: run from the root,
# agent-manager.test.ts does not load (`describe is not defined`).
cd packages/server
# The fork's own files first: the cheapest signal.
vt src/server/agent/create-agent/create.airoom.test.ts
vt src/server/agent/tools/paseo-tools.archive-guard.airoom.test.ts
vt src/server/agent/host-operations/index.airoom.test.ts
vt src/server/agent/providers/claude/agent.interrupted-turn-tasks.airoom.test.ts
# Upstream's suites for patched files: where a patch contradicting upstream intent shows.
vt src/server/agent/agent-subscriptions/agent-subscriptions.test.ts
vt src/server/agent/agent-messages/delivery.test.ts
vt src/server/agent/create-agent/create.test.ts
vt src/server/agent/mcp-server.test.ts
vt src/server/agent/agent-manager.test.ts
vt src/server/agent/provider-registry-wrap.test.ts
vt src/server/agent/plugin-provider-extends.airoom.test.ts
vt src/server/agent/provider-snapshot-manager.test.ts
vt src/server/agent/provider-registry.test.ts
vt src/server/agent/plugin-provider.test.ts
vt src/server/persisted-config.test.ts
vt src/server/agent/providers/codex-app-server-agent.test.ts
vt src/server/agent/providers/codex-interrupted-turn-terminals.test.ts
vt src/server/agent/providers/claude/agent.test.ts
vt src/server/schedule/service.test.ts
vt src/server/agent/agent-prompt.test.ts
vt src/server/workspace-archive-service.test.ts
vt src/server/workspace-archive-operations.test.ts
vt src/server/workspace-archive/index.test.ts
vt src/server/bootstrap.smoke.test.ts
# The scope of agent-send-interrupt: upstream's raw-RPC, CLI, client and protocol guards.
vt src/server/daemon-e2e/agent-message-behaviors.test.ts
# The end-to-end suites of _Where the tests live_. Run them below a one-minute load of 16; a timeout at the 5 s default
# is load.
vt src/server/agent/agent-mcp.e2e.test.ts --testTimeout=30000
vt src/server/connected-hosts/hosts.e2e.test.ts --testTimeout=30000
vt src/server/daemon-e2e/daemon-restart-resume.e2e.test.ts --testTimeout=30000
vt src/server/workspace-archive/workspace-archive-safety.e2e.test.ts --testTimeout=30000
vt src/server/workspace-archive-record-scoped.e2e.test.ts --testTimeout=30000
cd ../..
# The CLI, client and protocol packages have no vitest config of their own: from the root.
vt packages/cli/src/commands/agent/send.airoom.test.ts
vt packages/cli/src/commands/agent/send.test.ts
vt packages/cli/src/cli-surface.test.ts
vt packages/client/src/daemon-client.test.ts
vt packages/protocol/src/messages.active-turn-behavior.test.ts

npm run format:check
npm run lint
git push origin airoom/patches
```

When a run fails on an upstream assertion a carried patch deliberately changes, adapt that
assertion in place with a comment naming the patch; never restore upstream's expectation or
delete the case. Update this file in the same commit as any patch change, and delete a
patch's section when it lands upstream.

### After the push

A sync reaches no seat until the room activates it, and the room's `paseo-upgrade` runs that
activation one step per subcommand, in an order it enforces: `paseo-upgrade --help` is the order
and the commands. Two facts are this repository's:

1. **The sync lands by fast-forward** of `airoom/patches` to the reviewed head.
2. **Skills go live when the clone advances, before any restart.** Seats reach this repository's
   `skills/` through membership links into the live clone's working tree; read the change with
   `git diff --name-only <old-revision>..HEAD -- skills/`.
