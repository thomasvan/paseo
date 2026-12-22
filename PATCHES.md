# PATCHES

Local patches carried on `airoom/patches` (fork `thomasvan/paseo`) on top of upstream
`getpaseo/paseo`. A patch is a change this fork makes to upstream code; git holds how each one
came to be, and this file says what each one does now, why, and how to carry it through a sync.

In a file upstream owns, every hunk of `git diff -U0 <v0.19.0> HEAD -- packages/` carries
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

- `wakeup-each`: in `finish-subscriptions/index.ts`, `createFinishSubscriptions`' nested `suppressed`
  (`return !parented(record, result)`), and, nested in its `run`, `writeGateOpen`, `openGate` and
  `turnObserved`, the `rearms: boolean` member of the return type of `decide`, and the hunk of
  `run` that reindents the closure initializer of `current` (#13284's, which the formatter
  reflows under the fork's wider type, its `rearms` and `rearmId` members marked); in
  `internal/observation-buffer.ts`, the doc comment of `createObservationBuffer`, the
  `consumedTurns` read in its `next`, its nested `see` and its returned `state()`; in
  `internal/observation-stream.ts`, the `state()` of the object `openFinishObservation` returns; in
  `create-agent/create.ts`, the `labels` spread in `resolveMcpCreateAgent`; in
  `tools/paseo-tools.ts`, the `notifyOnFinish` of `createToolCatalog`'s agent-scoped send schema
  (the removed default and the description), the parameter list of its `send_agent_prompt`
  handler and the first condition of its nested `prepareRemoteNotification` (upstream's
  `notifyOnFinish === false` clause removed); in `app/e2e/support/helpers/subagents.ts`, `.toBe(finishes)` in
  `delegateFleetThroughMcp`'s `expectCompletion`. Tests: in `finish-subscriptions.test.ts`,
  `following` (its `watch` parameter and the `register(watch)` call), the test "failed removal
  after dispatch acknowledgment retries only storage, preserving the accepted outcome" (its comment
  on the one record kept and its `waits.length === 2` wait), and the test "a child the caller does
  not own is reported once and the watch ends when it settles" (its removed comment and `"peer"`
  assertion), these two in the describe "a child that ends its turn with work pending"; the test "a
  child that messages its caller and finishes cleanly ends the watch without a finished notice" in
  the describe "suppressing redundant finished notices after an explicit child report" (its
  `waits.length === 2` wait); in `mcp-server.test.ts`, the `parentPrompts()` lengths of the `it`s
  "reports the turn end now with its background task, and again when the task wakes the child" and
  "sends the final finish when the background task stops without another turn"; the `awaitingTurn`
  expectations of the test "remote finish observation survives a permission checkpoint until
  resumed completion" in `hosts.e2e.test.ts` (a comment, a message and the expectation) and of the
  test "durable finish subscriptions recover a running child after restart (abrupt=%s)" in
  `daemon-restart-resume.e2e.test.ts` (two); in `providers/opencode/bridge.test.ts`, the send
  schema's `notifyOnFinish` expectations of the test "advertises agent-scoped schemas that execute
  through both bridge plugins".
- `detached-arg`: in `mcp-parity.e2e.test.ts`, `createCanonicalChildAgent` and the `test.each`
  titled "create_agent with $args keeps the parent agent label: $parentLabel" in
  `describe("Suite A: Core Fixes")`.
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
- Test-only: the imports a marked test needs, in `mcp-server.test.ts` (from `./import-sessions.js`,
  `@getpaseo/client/internal/daemon-client`, `./providers/pi/agent.js` and
  `./providers/pi/test-utils/fake-pi.js`) and in `providers/codex-app-server-agent.test.ts` (from
  `./codex/app-server-transport.js` and `../../test-utils/agent-messages.js`); and the fork guards of
  _Where the tests live_: the test "refuses a manual run while a scheduled claim is in flight" in
  the describe "ScheduleService" of `schedule/service.test.ts`; in `mcp-server.test.ts`, the `it`
  "excludes an archived agent that is also live from list_agents" in the describe "agent snapshot
  MCP serialization", and the describe "an agent's slash command to a closed agent" with its `it`
  "runs out of band after the agent loads, and starts no turn"; and the fork-only
  `create-agent/create.airoom.test.ts`, which has no marker.

Test rows a patch adds to an upstream suite are named in its section, and fork-only test files
open with a header in either form, as above. When a hunk conflicts, re-apply the patch's intent
onto upstream's current shape from its section below; do not restore an old diff. Find the
unmarked sites by walking `git diff -U0 <previous target> HEAD -- packages/` hunk by hunk, not by
the markers.

## Current upstream sync

`airoom/patches` carries upstream tag `v0.21.5` (commit
`64cadf189b75995e11d61016ea9b2ec940967a97`, tag object `3c8ea70c93c7df3b00e6c29051fa237f0d342297`),
merged by its OID into the previous sync commit. The gate admits it by the release-tag path over
`29bb54dfe`: `git cherry` marks thirteen commits of the tag `+`. Four are v0.21.3's. Of the nine new ones, the changelog commits `a62ddd1e9` and
`2277e1947` change only both changelogs; the cuts `1b94bf4a0` and `7c15f21ed` add only the eight
Android changelogs the gate lists for v0.21.5 and otherwise change only `version` and
`@getpaseo/*` pins; `f2d793000` and `64cadf189` change only `nix/npm-deps.hash`; and three are
admitted by OID: `d1ceeb55b` (#13332, a release-script timeout, `docs/` and `scripts/` only, main
`96fcd934d` in other context lines), `ec1ff591c` (#13427, main `c27ea5dde` in other context
lines: main's route is `/_internal/mcp/agents`) and `fb194e60e` (the `createPaseoMcpServer` helper
#13427 needs, byte for byte main's, which main carries inside #11988). The next sync's
`PREVIOUS_TARGET` is `64cadf189`.

One upstream row fails at v0.21.5 on stock as on this branch: `daemon-restart-resume.e2e.test.ts`'
`Stop holds the queue and its finish notice across a restart until the next prompt`, which expects
a person's prompt to carry a held agent message that #11915 leaves in the queue. `daemon-restart-resume.e2e.test.ts`' `createBusyAgent` waits 15 s for a held
turn to be stored `running` and misses it now and then, on stock as here, failing whichever of its
rows it serves.

Since #12599 `/mcp/agents` refuses a request without a bearer, so the room's seats reach the
Paseo tools through Paseo's own injection (`daemon.tools.enabled: true`); the v0.21.3 sync retired
`native-tools-injection-independent`, whose only effect was with injection off. Since #13427 a
Claude seat takes those tools in process, through an SDK MCP server over the same caller-scoped
catalog (`createPaseoMcpServer`), and mints no `/mcp/agents` bearer; other providers keep their
delivery. Upstream #12505
fixed the unidentified-turn interrupt `codex-foreground-release` carried, and its other parts
stay.

The v0.19.0 sync retired `pi-capture-rejection-observed` (upstream #11329 observes the pending result in
`waitForExtensionResult`) and `agent-message-raw-body` (upstream #11175 writes every body raw,
followed by a trailing `<paseo-message … length=N/>` marker, so no escape is left to undo). A
transcript an earlier fork build wrote with `body="raw"` replays through upstream's
`COMPAT(leadingPaseoSystemEnvelope)` parser, which unescapes the body as XML: a body holding a raw
`<`, `>` or bare `&` falls back to a plain user row without its sender.

Two behaviours are upstream's, not the fork's: an urgent slash command beside messages still in
their quiet window, sent to a closed agent that is not archived, runs alone ahead of them; and a
batch a Codex compaction refuses is held for the recipient's next prompt (#11424, and since #11915
also a batch a transient dispatch error or run-start timeout cut off), which
`compact-reserves-turn` keeps from happening for a compaction. Finish notices enqueue as `steer`
since #11915, so a notice joins a running caller turn whose provider can steer.

Two tags say "remove after 2027-01-17", both unchanged at v0.21.5: `COMPAT(detachedCreate)` in
`agent/create-agent/intent.ts` and `COMPAT(nestedCreateAgentPlacement)` in
`agent/tools/paseo-tools.ts`, upstream's only route to an agent-scoped detached create. A target past that date may delete either; read both before the
merge, and see `detached-arg` for what it must do first.

## The patches

| Patch                                                         | What it fixes                                                                                 | Upstream                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`wakeup-each`](#wakeup-each)                                 | a caller hears every finish of a child it owns or created, once each, across restarts         | Discussion [#4669](https://github.com/getpaseo/paseo/discussions/4669) and [its comment](https://github.com/getpaseo/paseo/discussions/4669#discussioncomment-19998841); issues [#6346](https://github.com/getpaseo/paseo/issues/6346) and [#11277](https://github.com/getpaseo/paseo/issues/11277), both closed |
| [`detached-arg`](#detached-arg)                               | the advertised `create_agent` schema can ask for a detached child                             | Discussion [#4670](https://github.com/getpaseo/paseo/discussions/4670)                                                                                                                                                                                                                                           |
| [`codex-foreground-release`](#codex-foreground-release)       | a Codex session's foreground slot is released on every path that ends its turn                | issue [#11316](https://github.com/getpaseo/paseo/issues/11316), whose unidentified-turn interrupt #12505 fixes; issue [#3256](https://github.com/getpaseo/paseo/issues/3256) and PR [#4041](https://github.com/getpaseo/paseo/pull/4041), closed                                                                 |
| [`agent-send-interrupt`](#agent-send-interrupt)               | an agent's unflagged send interrupts a running turn                                           | Discussion [#7526](https://github.com/getpaseo/paseo/discussions/7526)                                                                                                                                                                                                                                           |
| [`interrupted-turn-tasks`](#interrupted-turn-tasks)           | an interrupted Claude turn's shell commands end, its background ones included                 | PR [#7524](https://github.com/getpaseo/paseo/pull/7524), issue [#7521](https://github.com/getpaseo/paseo/issues/7521), both open                                                                                                                                                                                 |
| [`compact-reserves-turn`](#compact-reserves-turn)             | agent messages queued behind an urgent Codex `/compact` wait for the compaction, not get lost | issue [#11278](https://github.com/getpaseo/paseo/issues/11278), open                                                                                                                                                                                                                                             |
| [`plugin-acp-startup-stderr`](#plugin-acp-startup-stderr)     | retain bounded child stderr on plugin ACP initialization failure                              | fork only; not offered upstream                                                                                                                                                                                                                                                                                  |
| [`plugin-provider-extends`](#plugin-provider-extends)         | a custom provider can extend a plugin provider                                                | fork only; not offered upstream                                                                                                                                                                                                                                                                                  |
| [`provider-system-prompt-file`](#provider-system-prompt-file) | a plugin provider entry can name a file-backed system prompt                                  | fork only; not offered upstream                                                                                                                                                                                                                                                                                  |
| [`archive-guard`](#archive-guard)                             | an agent cannot archive another agent, or its workspace, over live work                       | fork only; not offered upstream                                                                                                                                                                                                                                                                                  |

Ten patches, 309 marker sites.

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
- `create-agent/create.airoom.test.ts`, its two rows: the create path registers its finish
  subscription pending before the first prompt's dispatch, rejects it when that prompt fails
  and accepts it only after dispatch. The rows drive an injected `FinishSubscriptions`.
- `mcp-server.test.ts`, `excludes an archived agent that is also live from list_agents`: an
  archived agent resumed into memory for a history read stays out of a default
  `list_agents`, which since #12224 lists through `AgentDirectory.list`; the guard fails when the
  directory's final archive filter is gone. Its fixture offers the archived record through
  `listActive`. U's `archive-discovery.e2e.test.ts` covers the case outside `test:integration`.
- `mcp-server.test.ts`, `an agent's slash command to a closed agent runs out of band after the
agent loads, and starts no turn`: an urgent command to a closed agent that is not archived
  loads it and runs out of band; #10611's rows send to archived agents only.

Upstream CI does not run `mcp-parity.e2e.test.ts` (the server's `test:integration` list does not
name it), so a sync runs it by hand. `agent-mcp.e2e.test.ts` is in that list and carries no
patch, but its offline MCP cases guard the agent MCP route, so a sync runs it too. `mcp-parity.e2e.test.ts`
carries `detached-arg`'s rows; its `list_providers returns providers` timed out at 30 s on the
room's host at v0.14.0 and is upstream's. `connected-hosts/hosts.e2e.test.ts` is in that list and
carries adapted assertions and fork rows; a sync runs it by hand too. See `Sync procedure`.

## wakeup-each

- **What:** a finish subscription in `agent/finish-subscriptions/` whose child the caller owns
  re-arms once it settles, instead of being removed, behind a gate whose state its
  stored record keeps as `awaitingTurn: true`. The caller owns a child it is the parent of, or
  one it created itself, detached included. Every other subscription ends as upstream's does, and
  a send with `notifyOnFinish: false` removes the pair's subscription.
  - **Upstream's follow stays as written** (#10864, #11175 and #11583, `internal/following.ts`
    and `internal/report-tracker.ts`, untouched): every turn end reports `finished` at once; one
    with pending work names it ("It still has …"), writes `followingSince` before the send, and
    the subscription follows the child, reporting each later turn end, until a turn end or a work
    change with nothing pending sends the final `finished`, or the 24-hour limit sends a final
    `finished` that says Paseo stopped following. A turn whose last act was the child's
    `send_agent_prompt` to its caller sends no `finished` (#11583's report tracker), and a turn
    run only from finish notices sends no interim notice while the watch follows (#11969's
    `notificationOnly`). A notice enqueues as `steer` (#11915), and a steer Claude holds in its
    live query is pending turn work (#11872), so the turn end before it is interim. The patch layers on what
    happens once that subscription settles. Its follow writes go through the watch's own store wrapper in `run`
    (`followStore`): serialized and abort-checked like every other write of the watch, so a
    supersession is never undone by a late follow write, and the follow write also
    clears `awaitingTurn`, because a followed child has ended a turn.
  - **Re-arm.** A settled `finished` (the limit's final one included, and one upstream leaves
    silent because the child already reported to the caller, so a Supervisor whose Lead messages
    it still hears the Lead's later turns), or a delivered `was closed`, of a child that is not
    archived, re-arms when the child is `owned`; any other outcome, and any outcome of a child
    that is not, keeps upstream's remove-and-stop. The re-arm is one serialized, abort-checked
    `put` of the oldest captured record under a fresh id, without `followingSince` (so the limit
    never runs on a watch that is only idle) or `messageId` (its message was delivered), and with
    `awaitingTurn: true` unless a turn was observed since the delivered terminal (a kept read,
    below, that took a terminal after a turn counts), then removal of the captured ids, then a
    fresh `createFollowing` over the re-armed record. The fresh id is drawn once per outcome, so a
    retry after a failed removal rewrites the same record; it exists because upstream names a
    final notice `<record id>:final`, and the next cycle's notice is another message and another
    timeline row. The watch keeps its report tracker across cycles: the next turn's `turn_started`
    clears the previous turn's report. The same check runs again once the write has
    landed: a turn observed during the write, or a terminal after a turn that the kept read took
    during it (which consumes the turn, so `turnPending` no longer shows it), opens the stored
    gate through the gate-open write below. The abort check stops a superseded watch's late write
    from bringing back a record that `accept` removed.
    Whether a notice re-arms is decided before it is sent, and decided again once the caller has
    taken it, before the write: a watch re-arms only if both read the child as the caller's. A
    limit notice whose watch re-arms says "You will be notified when it finishes a later turn,
    errors, or needs permission." in place of upstream's "Check the agent with
    `get_agent_status`.", and one whose watch ends keeps upstream's text (`continues` in
    `internal/notification.ts`).
  - **The report tracker** (#11583's, `internal/report-tracker.ts`) keeps a child's report turn
    silent. Upstream reads every `running` tool event after the report as new work, so a shell
    call that carries the report clears it: pi re-emits `running` for the same call with each chunk
    of output, and Codex announces a command only after it starts, so the call's own `running`
    arrives after the report it made (both observed on a scratch seat instance during the v0.19
    sync). Stock reaches no one through that leak, since its watch ended at the child's first
    finish; the re-armed watch delivers it and the owner takes a turn on it. The patch reads an
    update of a call already running as no new work, and when nothing ran as the report landed,
    adopts the next call to start as the one that made it; a send tool's frame ends that wait
    (a remote child's send frame can arrive after its report, and the call after it is new work).
    Adoption takes exactly one call, by design: the stream cannot tell the report's own call from
    a new one, so the trade-off is that a report that arrives with no send frame and no call of
    its own, followed by exactly one genuinely new call, loses that turn's `finished`; a second
    new call still counts as work.
  - **The limit** reads the child, not the follow's snapshot: upstream's follow holds the last
    terminal it decided, which a watch recovered while following never saw, so at the limit
    ownership and archive state come from the child as it stands (`state()`, below). And the
    observation read that the limit, or a recheck, wins
    `following.next`'s race over stays the watch's next read (`reading` in `run`): a fresh read
    beside it would leave the old one to take the child's next terminal unseen once the watch
    re-arms, while the caller has not yet taken the limit notice. Upstream drops that read,
    which is harmless where the limit ends the watch.
  - **Ownership** is read at each re-arm decision from the child as it stands (`owned` over
    `childNow`): a terminal carries the labels of its own moment, and a detach, a reparent or a
    label patch of an idle child publishes nothing the observation sees, because the local
    observer passes no idle `agent_state` (upstream's filter in `internal/observation.ts`, kept).
    The session's `state()` (`internal/observation-stream.ts`) asks the child's host first, an
    optional `current` on `HostObservation`: the local host reads the live agent, else its stored
    record (`internal/observation.ts`), and a remote host fetches the agent over the observation's
    open route (`host-operations/index.ts`). A host that cannot answer leaves the latest state the
    stream published (the buffer's `state()`, fed by every published snapshot and the initial
    wait, which waits for the first one). The child's parent label names the caller on this server (`parented`, the reading upstream's
    `suppressed` does for a create subscription, and still the only one it does), or its creator
    mark does. A send's `accept` supersedes the create path's record with one that carries no
    `requireParentOwnership`, so a flag read at registration would turn a Lead's own Worker
    one-shot after the first follow-up; the labels cover that record and a local and a remote
    child alike. The re-arm is the only place a record is written back after a delivery, and
    every watch, recovered ones included, reaches it through `run`, so the check covers a
    registration path no search found. Two root seats that prompt each other each hear one
    finish per send; a seat and the detached child it created hear, the creator every finish of
    the child and the child one finish per send, and the notices end with the sends.
  - **The creator mark** (`agent/creator-mark.ts`) is two labels: `airoom.creator-agent-id`,
    and `airoom.creator-server-id` when the creator is on another host than the child (absent,
    it means the child's host, as the parent label's server does). It names the direct creator
    only: a child its child created is not the caller's. The create paths write it once:
    `create.ts`'s MCP branch names the calling agent (`create_agent` on this host), the routed
    create in `host-operations` names the calling agent and this host, and each replaces a mark
    the requested labels carried. A create with no calling agent (the Hub, a schedule) writes
    none. A create through the client RPC or a session import takes its labels as given: that
    is how a routed create's mark reaches the destination, so an authorised client can write a
    mark there, and its effect is that the named agent's watches on that child re-arm.
    `AgentManager` drops the mark's two keys from every label patch it applies (`writeLabels`,
    `writeStoredMetadata`, `unarchiveSnapshot`), so `update_agent`, a detach, a reparent through
    a parent-label edit, an import's unarchive and a send leave it as written. The mark lives in
    the labels, not in a new stored field, because the watch reads ownership from the child's
    snapshot and a remote child's labels already travel in it; a stored field would need a
    protocol field and the destination's support. A detach still ends a create subscription
    through upstream's `suppressed`; the creator's next send registers one that the mark keeps.
  - **A notify-off send ends no watch.** A `send_agent_prompt` with `notifyOnFinish: false`
    arms no watch of its own and leaves every watch the caller already holds on that child as it
    is: pending dispatch, following a turn, or re-armed and waiting. The turn it starts, or rides,
    is reported by that watch, so the cost is one `finished` for a turn that also carried a
    notify-off message: an extra notice costs the caller a turn, where a lost one strands it.
    Until the v0.19 sync the fork cancelled the pair's watches here, and a notify-off message sent while
    a notify-on send's turn ran ended the watch on that turn, so its finish reached no one
    (observed live during the v0.19 sync). A watch the caller holds now ends only as upstream's
    do, or through the re-arm rule above (a detach, an archive, a child it no longer owns).
  - **A send to the caller's owner is notify-off by default.** `notifiesOnFinish` in
    `tools/paseo-tools.ts`, for the local and the routed send: an omitted `notifyOnFinish` arms a
    watch, except where the caller's parent label or creator mark names the recipient on its host.
    The agent-scoped schema carries no default, so an omission reaches the handler, and an
    explicit `true` still arms the watch. Its description says a notify-off send keeps the
    watches the caller already holds on that agent. A message to an owner already reaches it, and the
    owner's own re-armed watch reports every turn of the caller: a watch the other way made each
    of the owner's turn ends wake the caller while the owner still waited on another agent
    (#11175 reports every one), and each such turn woke the owner again, two model turns a cycle
    until that agent settled.
  - **The gate** opens on a turn the child runs, whatever started it: a running snapshot, or
    a `turn_started` that carries a `turnId` (`internal/observation-stream.ts`, the top of
    `observeState`). Since v0.19 the local observer forwards a turn's own `turn_started` with no
    snapshot, and a fast turn may publish no running state, so the event's `turnId` opens the gate
    on its own; an activity event without a snapshot leaves the child's latest state as it was. A
    remote host re-fetches the snapshot per event, so its `turnId` opens the gate after a fast turn
    too. A `turn_started` with no `turnId` (an older local observer's synthetic open) opens it only
    on a running snapshot.
    An `initializing` snapshot never opens it: a session load publishes one, a history read
    included, and every turn after the load publishes `running`. Opening writes the record
    without the field, once per waiting-to-open change; a write that fails stays owed and is
    retried with the subscription's backoff, and a graceful close makes one last attempt, so a
    restart still reads the turn. After a re-arm each queued terminal is judged by its own stamp
    (below), never by a turn that is merely pending, because a repeat of the settled turn can
    still be queued ahead of a later turn's finish. A followed cycle is open whatever the stamps
    say: upstream reads a work change there as the child settling.
  - **Recovery** starts the gate waiting only when every record in a caller-child-server group
    awaits, so a fresh registration is not hidden behind an older re-armed record.
  - **Outcomes** (the room's D-Q2): an archived child sends `was closed` and disarms, with no
    turn needed; while the gate waits, any other terminal of a child that is not archived is
    silent and the watch stays armed. Archive state comes from storage through the
    `childArchived` dependency (`bootstrap.ts`), because the live closed payload carries
    `archivedAt: null`; a remote child is archived only when its payload says so. A closure
    notice (#13284: the child was archived or deleted before the caller's queued message reached
    it, `undeliveredReason` on the record) ends its watch as upstream's does and never re-arms; a
    caller that also holds a re-armed watch on that child hears that watch's `was closed` too.
  - **The buffer** (`internal/observation-buffer.ts`) queues terminals first in, first out, and
    stamps each with whether a turn came between it and the one before, so two finishes inside
    one acknowledgement window both arrive and a repeated terminal is recognised. Upstream's
    `workChanged` result (#10864's `background_work` branch in the stream) is no turn end: it
    never takes a turn's stamp, so a turn's own finish behind it still reads as following that
    turn; a real terminal replaces a queued work change; and a work change behind a queued real
    terminal is dropped, as upstream's one slot drops it, because that terminal's decision reads
    the pending work as it is then. The initial snapshot's terminal is pushed only while no real
    terminal has streamed (`terminalSeen`), where upstream pushes it whenever its slot is empty:
    a consumed streamed terminal then leaves the slot empty, and a re-armed watch would deliver
    the baseline as a second finish, while a queued work change, which upstream lets block the
    baseline, is no turn end.
  - **Pending work:** a watch that waits for a turn and holds no outcome (`watch.awaiting`) is
    left out of `delegationWatches` and `awaitedCount`. It counts neither in
    `hasPendingForCaller` (a re-armed watch does not pin its caller, or through the family walk
    the caller's parent, against idle-runtime cleanup), nor in `awaitsDelegates` (a Lead whose
    only watches wait on idle Workers settles as `finished` to its own caller, not "still
    working: agents it is waiting on"), nor in the caller's waiting-on count (#12252), which also
    holds the caller's `finished` attention notification while it is above zero (#13128).
    Every change of `watch.awaiting` goes through `markAwaiting`, so `onAwaitedChange` listeners
    hear a watch start or stop waiting. A watch that starts waiting rechecks its caller's
    followers (`recheckCallerOf`), as upstream does for a watch that ends without telling.
    Upstream's `recheckOnStop` (#11969) fires only when a watch ends with a notice; a re-armed
    watch keeps its set until then.
- **Why:** a caller that drives one long-lived child across many prompts has to hear every
  finish, exactly once, across restarts; upstream follows a child only within one delegation and
  reports nothing once it has settled ("A child that has settled is not reported again,
  including later human turns", #10864). A caller that only messages a seat it does not own
  asked about one reply, and re-arming that watch let two root seats wake each other on every
  turn until one errored. A seat that created a child detached drives it as a parent does: a
  Supervisor seats each Lead detached and needs every one of its finishes. No field of the
  agent record tells a child stopped mid-turn from one stopped idle (a restart rewrites
  `running` to `closed`, a graceful stop stores every agent `closed`, and an agent-sourced
  prompt never moves `lastUserMessageAt`), so the watch writes that mark itself. An
  unconditional re-arm sends a false notice on every reattach to an idle child and pins the
  caller for good.
- **Accepted gaps:** a crash between a turn's start and the gate-open write leaves the watch
  silent and armed; a turn started by the stop-time message flush, which runs after the watches
  close, is cut off silently; a remote child that runs and finishes while this daemon is down
  is missed; a crash inside the acknowledgement window repeats one notice; an archived caller's
  idle watch lingers until the child's next terminal or the next restart; a record an earlier
  build of this patch re-armed for a child the caller does not own delivers its next turn's
  terminal once more, then is removed;
  an observation that fails before it reports any state of the child, on a host that cannot
  answer `current` either, leaves the limit only the follow's own snapshot, so a watch recovered
  while following that reaches the limit then is one-shot; a remote host that cannot answer
  `current` leaves the decision the child's latest published labels, so a detach there while the
  child is idle is seen only at its next stream event; a detach between the re-check after the
  acknowledgement and the re-arm's write re-arms the watch, whose next terminal is then judged
  unowned, delivered and ends it; a crash between the re-arm's write and the gate-open write
  after it is the first gap above.
  A child created before the creator mark carries none, and no record says who created it, so
  it is owned only through its parent label: one created detached, or detached since, is
  one-shot, and its creator hears one finish per send until the child is created again. A
  child on a host whose build predates the mark carries the mark the routed create wrote, but
  that host's label edits can move it, and a create made on that host writes none. The
  shutdown order in `bootstrap.ts` (watches close before message delivery) stays upstream's:
  delivery throws once closed, and finish notices go through it.
- **Re-applying:** a record upstream wrote has no `awaitingTurn` and delivers its first terminal;
  a rollback to upstream drops the field on load, and every record this patch re-armed then
  delivers the child's stored state once. The store schema carries `awaitingTurn` beside
  upstream's `followingSince`. The shape check under _Sync procedure_ prints the lines to read;
  read the control flow around them for this shape:
  - the gate hook sits in `observeState` before `recordActivity`'s early return (which takes
    `turn_started` and tool calls) and fires on a
    running snapshot or a `turn_started` with a `turnId`, with or without a snapshot, never on an
    `initializing` snapshot or a `turn_started` with no `turnId` alone, and a snapshotless activity
    event does not overwrite the latest state;
  - the buffer keeps a queue, not one slot, and a `workChanged` entry never takes a turn's stamp;
    upstream's permission-notice hold (#12625) sits beside the queue, not in place of it;
  - a closure record (`undeliveredReason`) takes no follow and holds its pre-decided notice, so
    `following` is optional and re-created by each re-arm;
  - `run` starts the gate waiting only when every captured record awaits, drops a gated terminal
    of a child that is not archived unless the cycle follows, passes `following` a serialized,
    abort-checked store, re-arms on a settled `finished` (delivered, the limit's, or left silent
    by the report tracker) or a not-archived `was closed` of an `owned` child (parent label or
    creator mark, read from the child as it stands through `state()`, before the notice and
    again once it is taken) through `serialize` with an abort check first, under a fresh id drawn
    once per outcome, clearing `followingSince` and `messageId` and starting a fresh follow, and
    removes on every other outcome;
  - `delegationWatches` and `awaitedCount` skip `watch.awaiting`, and `watch.awaiting` changes
    only through `markAwaiting`;
  - `create.ts` and the routed create write the creator mark, and `agent-manager.ts`'s three label
    patches pass through `withoutCreatorMark`;
  - a notify-off `send_agent_prompt`, local and routed, registers no watch and touches none the
    caller holds; `notifiesOnFinish` reads false for an explicit `false` and for an omitted flag
    toward the caller's owner;
  - `bootstrap.ts` passes `childArchived` and still closes the finish subscriptions before
    message delivery.
- **Retire when:** upstream re-arms a watch for a child its caller owns, or otherwise reports
  every later finish of such a child to its caller. Issues
  [#6346](https://github.com/getpaseo/paseo/issues/6346) and
  [#11277](https://github.com/getpaseo/paseo/issues/11277) asked for it and are closed (#11277
  by the bot on 2026-11-29: ideas go to Discussions); Discussion
  [#4669](https://github.com/getpaseo/paseo/discussions/4669) and
  [its comment](https://github.com/getpaseo/paseo/discussions/4669#discussioncomment-19998841)
  are the open place. Until then each sync re-conflicts on `index.ts`'s `run`, the buffer and
  the store schema.
- **With `agents.resumeOnStartup`:** off (the default), a start repairs `running` records to
  `closed` and sends nothing; the mid-turn rule above tells a caller its child was cut off. On,
  the observer waits for the resume's dispatch (`waitForResume` in `internal/observation.ts`,
  wired in `bootstrap.ts` beside `childArchived`), a running snapshot opens the gate, and the
  resumed finish is delivered and re-arms, so the store keeps one record with `awaitingTurn: true`
  where upstream's is empty.
- **History loads:** a timeline fetch that loads a stored, acknowledged child leaves its record
  awaiting, so a crash restart afterwards sends nothing.
- **Tests:** `finish-subscriptions.airoom.test.ts` drives `createFinishSubscriptions` on the real
  JSON store through the real `openFinishObservation` over a child fake that publishes what the
  local observer does; its titles name each scenario (the cut-off across a crash and a graceful
  stop, a history load followed by a crash restart, two finishes inside one acknowledgement window,
  a rejected gate-open write, two root seats watching each other, a remote child's creator mark, a watch recovered
  while following, and each cycle's final notice under its own message id).
  `internal/observation-stream.airoom.test.ts` drives the gate signal and the queue on the `Host`
  fake; `internal/report-tracker.airoom.test.ts` drives the tracker with pi's and Codex's shapes and a
  remote report whose send frame arrives after it. `mcp-server.test.ts`, `send_agent_prompt with notifyOnFinish false`, drives the send tool:
  a notify-off send during a turn a notify-on send started, whose watch stays and reports that
  turn's finish once, a routed notify-off send that keeps the caller's watch on that host, and a
  send to the caller's owner, local and routed, that arms no watch unless it asks for one;
  `finish notices for a child the caller created` drives `create_agent`, `send_agent_prompt` and
  `update_agent` on one daemon (the mark kept through a label edit, a reparent made by the
  operator, since an agent caller may not write the reserved parent label (#11862), a detach,
  another agent's send and an import's unarchive, and the mark a routed create writes)), and a detached
  child and its creator prompting each other, where the child's sends to its creator arm nothing.
- **Adapted upstream rows:** each row that expects the one-shot behaviour of a child its caller
  owns is adapted in place with a comment naming the patch, and each #10864 row adapted for the
  re-arm has an unowned control beside it that keeps upstream's silence:
  - `finish-subscriptions.test.ts`, after a `was closed` of a child that is not archived: `retains
intent until parent dispatch acknowledgment, then restart sends nothing`, `restart coalesces
predecessor and queued candidate into one settled notification`, `dispatch failure retains
intent and retries the ordinary finish notification` (one record, awaiting a turn); `failed
removal after dispatch acknowledgment retries only storage, preserving the accepted outcome`
    (a predecessor and a queued candidate recovered as one group, so the re-arm's removal is the
    one that fails).
  - `finish-subscriptions.test.ts`, #13284's describe `undelivered queued prompt closure
notifications`: `reopen accept preserves in-flight undelivered notices, and restart restores
active + multiple undelivered watches without coalescing` (the reopened turn's `finished`) and
    `storage failure during clearRecipient still settles queued and active predecessor watches
without blocking` (a `was closed` of a child that is not archived): the closure records end and
    one record stays, awaiting a turn.
  - `finish-subscriptions.test.ts`, the describe `a child that ends its turn with work pending`:
    `reports the turn end at once with its pending work, then the final finish` (re-armed, no
    `followingSince`, a third wait, nothing pinned) beside `a child the caller does not own is
reported once and the watch ends when it settles`; `sends the final finish when its work
drains while it is idle, without another turn` (re-armed); `at the follow limit the caller
gets a final finished with the child's last reply` (the notice says the child will be
    reported, re-armed without `followingSince`, the limit, long past, sends nothing more, and
    the read the limit won over stays the watch's read) beside `a child the caller does not own
stops being followed at the limit and the watch ends` (upstream's ended text).
  - `finish-subscriptions.test.ts`, #11583's describe `suppressing redundant finished notices
after an explicit child report`: `a child that messages its caller and finishes cleanly ends
the watch without a finished notice` (re-armed silently, and the child's next turn is
    reported) and `a child that reports while pending work remains ends silently if that work
clears without another turn` (re-armed silently).
  - `mcp-server.test.ts`: `reports the turn end now with its background task, and again when the
task wakes the child` and `sends the final finish when the background task stops without
another turn` (a later autonomous turn of the parent's own child is reported once), beside `a
child the caller does not own reports nothing for a turn after it settled`; `does not wake the
parent again with a redundant finished notice after the child reports via send_agent_prompt`
    (re-armed silently); and `defaults agent-scoped prompts to background finish notifications`,
    whose parse carries no `notifyOnFinish` (the handler defaults it). `opencode/bridge.test.ts`'
    `advertises agent-scoped schemas that execute through both bridge plugins` reads no default on
    the send schema's `notifyOnFinish`. The held-queue rows
    (`keeps completion tied to queued dispatch acknowledgement`, `preserves %s dispatch
    notification semantics`) are upstream's bytes: the held message's pending watch outlives the
    notify-off "Recovery" send.
  - `connected-hosts/hosts.e2e.test.ts`: `durable remote finish intent survives origin restart and
unavailable-host recovery` and `remote finish observation survives a permission checkpoint
until resumed completion` (one re-armed record after a remote `finished` of a child the caller
    created there).
  - `daemon-e2e/daemon-restart-resume.e2e.test.ts`: `durable finish subscriptions recover a
running child after restart (abrupt=false)` and `(abrupt=true)` (one re-armed record after the
    second and third start).
  - The browser spec `subagent-origin-pane.spec.ts`, `MCP delegates to self and B and opens both
qualified children in ordinary conversations`, prompts each child twice, so the parent hears
    two finishes per child, and the fleet helper's `expectCompletion`
    (`e2e/support/helpers/subagents.ts`) takes the exact count.
  - Three rows of `mcp-server.test.ts`' `create_agent MCP tool` expect the creator mark naming
    the caller among the labels a caller's create passes to `createAgent`.
  - Both rows of `mcp-server.test.ts`' `reports %s permission requests and final completion`:
    the child carries the caller as its parent, so the watch re-arms and one record stays,
    awaiting a turn, where upstream's store empties.

  Rows whose watch the caller does not own are upstream's bytes: `finish-subscriptions.test.ts`'
  `remote finish intent protects its caller through registration, observation and delivery`, and
  both rows of `hosts.e2e.test.ts`' `remote prompt to a closed agent (archived=%s) reports its
new turn instead of stale closure`.

## detached-arg

- **What:** the agent-scoped `create_agent` schema in `tools/paseo-tools.ts` gains an
  optional `detached` boolean, and the canonical branch returns `parsed.detached ?? false`.
- **Why:** upstream accepts a detached request only through the COMPAT nested `relationship`
  shape, which the advertised schema does not mention, so a client that trusts the schema
  cannot ask for one.
- **No `.default(false)`:** a default injects `detached` into every parsed call, and the
  legacy schema is `.strict()`, so legacy placements would fail on the unrecognized key. Keep
  the field `.optional()` and coalesce at the read site.
- **How a parentless create happens today:** the canonical branch's `detached` travels as
  `resolvedArgs.detached` to `create.ts`, which passes it as `legacyDetached` to
  `resolveCreateAgentIntent` (`create-agent/intent.ts`). With it set, `parentAgentId` is null and
  the tagged `COMPAT(detachedCreate)` block deletes the parent label, including one injected
  through `labels`. `create.ts` also reads it for `requireParentOwnership`. So `detached-arg`
  depends on `COMPAT(detachedCreate)` and on nothing under
  `COMPAT(nestedCreateAgentPlacement)`: that tag covers only the legacy `relationship` parse,
  upstream's own route to `detached: true`.
- **Before 2027-01-17:** if upstream removes `COMPAT(detachedCreate)` or renames `legacyDetached`,
  the canonical branch's `detached: true` reaches an intent that keeps the caller as parent, and
  the child is no longer parentless. The patch must then make that create parentless itself: a
  non-COMPAT input on the intent that leaves `parentAgentId` null and strips the parent label,
  and the `requireParentOwnership` read kept in step. If upstream removes
  `COMPAT(nestedCreateAgentPlacement)`, the legacy parse and `.strict()` schemas go with it and
  the canonical branch is unaffected; the `.optional()` note above becomes moot.
- **Retire when:** upstream's advertised canonical schema can ask for a detached child.
- **Tests:** `mcp-parity.e2e.test.ts`, a two-row table beside the legacy-shape test, through
  `createCanonicalChildAgent`.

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
  start) and `close()`. A sync keeps the flush at every one of them. The fixes:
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
  and its finish notice across a restart until the next prompt`) ask for `queue` explicitly. `skills/paseo/SKILL.md`, `public-docs/cli.md`,
  `public-docs/orchestration-workflows.md`, `public-docs/mcp.md`, their `zh-CN` copies,
  `docs/agent-lifecycle.md` and `docs/glossary.md` state the default.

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
  read from the keys of upstream's `unstartedMessages` (#11872 made it a map of prompts and
  steers; it was the set `unstartedMessageUuids`), so a queued steer counts as one, as before.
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
  Through v0.18 the refusal reached `fail` and every message was lost. Since #11424 the queued
  start wait turns it into `AgentTurnStartRejectedError` (`waitForQueuedRunStart` in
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
`[stderr truncated]` before it when the cap cut it. The original error stays as `cause`. Without the patch a launcher's refusal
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
nothing. There is no bypass flag; `force` keeps its meaning, a dirty tree's deletion only.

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
- **The target** is the id `archive_agent` resolves from a prefix (#11920) before the guard runs,
  and the guard reads that resolved id. Upstream's `waitingOn` count is not a refusal reason.
- **`archive_workspace`** (`archiveByScope` with `guarded`) refuses while any non-internal agent of
  the workspace is unarchived, the caller included, naming each. It runs inside the checkout gate
  and never joins another caller's archive. It holds the workspace's admissions from before the
  check to the end of the archive: agent creation or session import into the workspace and unarchive
  of one of its agents meet the hold and are refused, and the hold first waits for admissions under
  way. Under the guard a failed agent list or agent archive throws instead of logging and
  continuing. Internal agents neither count nor survive.

Carry it through a sync by keeping those rules where upstream's archive, prompt-admission and
create paths now live. Coverage: `agent/tools/paseo-tools.archive-guard.airoom.test.ts` drives a
real `AgentManager` and storage through the tool catalog, and a test daemon through its agent
and top-level MCP routes and the websocket, its daemon row authenticating `/mcp/agents` with the
local credential; `mcp-server.test.ts`'s manager stub gains `waitForAgentClose` (marked), and
U's prefix case there reads the target before its agent-scoped archive (marked).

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
# sync" (v0.21.5 for the next one). Set A diffs from it, not from BASE: a tag cut from another
# release branch than the last target makes BASE older than that target, and the diff then
# carries the previous release branch's own commits, files no patch owns.
PREVIOUS_TARGET=64cadf189b75995e11d61016ea9b2ec940967a97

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

# The wakeup-each gate's shape, read rather than counted.
F=packages/server/src/server/agent/finish-subscriptions
for f in index.ts internal/observation-stream.ts internal/observation-buffer.ts internal/json-store.ts; do
  echo "== $f"
  git cat-file -p "$T:$F/$f" | grep -nE 'AIROOM-PATCH\(wakeup-each\)|awaitingTurn|followingSince|followStore|turnObserved|turnPending|turn_started|terminals\.|workChanged|childArchived|watch\.awaiting|serialize\(|signal\.aborted\) return|owned\(|rearms\(|childNow|current'
done
git cat-file -p "$T:packages/server/src/server/bootstrap.ts" | grep -nE 'childArchived|finishSubscriptions\.close|agentMessages\.close'
```

Read the control flow around the lines it prints against _Re-applying_ in `wakeup-each`.

The marker manifest on this branch, which the gate must reproduce unless a patch changed:

```
129 wakeup-each
 49 plugin-provider-extends
 41 archive-guard
 23 codex-foreground-release
 16 provider-system-prompt-file
 16 interrupted-turn-tasks
 14 compact-reserves-turn
 10 agent-send-interrupt
  9 plugin-acp-startup-stderr
  2 detached-arg
```

309 sites under 10 names.

Then merge and verify:

```bash
git merge "$UPSTREAM_OID"     # the pinned OID, not the ref

# --ignore-scripts keeps a just-merged upstream from running install scripts, but
# the repo's own postinstall applies the dependency patches under patches/, which
# the app typechecks against; run it through npm so node_modules/.bin is on PATH.
npm ci --ignore-scripts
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
vt src/server/agent/finish-subscriptions/finish-subscriptions.airoom.test.ts
vt src/server/agent/finish-subscriptions/internal/observation-stream.airoom.test.ts
vt src/server/agent/finish-subscriptions/internal/report-tracker.airoom.test.ts
vt src/server/agent/host-operations/index.airoom.test.ts
vt src/server/agent/providers/claude/agent.interrupted-turn-tasks.airoom.test.ts
# Upstream's suites for patched files: where a patch contradicting upstream intent shows.
vt src/server/agent/finish-subscriptions/finish-subscriptions.test.ts
vt src/server/agent/finish-subscriptions/internal/observation-stream.test.ts
vt src/server/agent/finish-subscriptions/internal/json-store.test.ts
vt src/server/agent/agent-messages/delivery.test.ts
vt src/server/agent/create-agent/create.test.ts
vt src/server/agent/mcp-server.test.ts
vt src/server/agent/providers/opencode/bridge.test.ts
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
vt src/server/agent/providers/pi/agent.test.ts
vt src/server/schedule/service.test.ts
vt src/server/agent/agent-prompt.test.ts
vt src/server/workspace-archive-service.test.ts
vt src/server/bootstrap.smoke.test.ts
# The scope of agent-send-interrupt: upstream's raw-RPC, CLI, client and protocol guards.
vt src/server/daemon-e2e/agent-message-behaviors.test.ts
# The end-to-end suites: upstream CI never runs the first two, and the third and fourth carry
# adapted assertions. Run them below a one-minute load of 16; a timeout at the 5 s default
# is load.
vt src/server/agent/mcp-parity.e2e.test.ts --testTimeout=30000
vt src/server/agent/agent-mcp.e2e.test.ts --testTimeout=30000
vt src/server/connected-hosts/hosts.e2e.test.ts --testTimeout=30000
vt src/server/daemon-e2e/daemon-restart-resume.e2e.test.ts --testTimeout=30000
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
