# PATCHES

Local patches carried on `airoom/patches` (fork `thomasvan/paseo`) on top of upstream
`getpaseo/paseo`. A patch is a change this fork makes to upstream code; git holds how each one
came to be, and this file says what each one does now, why, and how to carry it through a sync.

In a file upstream owns, every hunk of `git diff -U0 <v0.18.1> HEAD -- packages/` carries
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

- `wakeup-each`: in `finish-subscriptions/index.ts`, the `FinishSubscriptionPair` type, `key`
  (its `FinishSubscriptionPair` parameter), `createFinishSubscriptions`' nested `suppressed`
  (`return !parented(record, result)`), and, nested in its `run`, `writeGateOpen`, `openGate`,
  `turnObserved` and `createCycle`, and the `rearms: boolean` member of the return type of `decide`;
  in `internal/notification.ts`, `formatFinishNotificationBody` (`!params.continues`); in
  `internal/observation-buffer.ts`, the doc comment of `createObservationBuffer`, the
  `consumedTurns` read in its `next`, its nested `see` and its returned `state()`; in
  `internal/observation-stream.ts`, the `opensTurn` line in `observeState` and the `state()` of the
  object `openFinishObservation` returns; in `create-agent/create.ts`, the `labels` spread in
  `resolveMcpCreateAgent`; in `tools/paseo-tools.ts`, the closing brace of the notify-on-finish
  branch in `createToolCatalog`'s `prepareRemoteNotification`; in
  `app/e2e/support/helpers/subagents.ts`, `.toBe(finishes)` in `delegateFleetThroughMcp`'s
  `expectCompletion`. Tests: in `finish-subscriptions.test.ts`, `following` (its `watch` parameter),
  the test "failed removal after dispatch acknowledgment retries only storage, preserving the accepted outcome" (its comment on the one record kept and its `waits.length === 2` wait),
  and the test "a child the caller does not own is reported once and the watch ends when it settles"
  (its removed comment and `"peer"` assertion); this test and `following` sit in the describe "a child that
  ends its turn while it is still working"; in `mcp-server.test.ts`, the `parentPrompts()` length of the `it`
  "a child the caller does not own reports nothing for a turn after it settled"; the `awaitingTurn` expectations of the test "remote finish observation survives a permission checkpoint until resumed completion" in `hosts.e2e.test.ts` (a comment, a message and the expectation) and of the test "durable finish subscriptions recover a running child after restart (abrupt=%s)" in `daemon-restart-resume.e2e.test.ts` (two).
- `detached-arg`: in `mcp-parity.e2e.test.ts`, `createCanonicalChildAgent` and the `test.each`
  titled "create_agent with $args keeps the parent agent label: $parentLabel" in
  `describe("Suite A: Core Fixes")`.
- `codex-foreground-release`: `AgentSession.releaseForegroundTurn` in `agent-sdk-types.ts`;
  `wrapSessionProvider` in `provider-registry.ts` (its `releaseForegroundTurn` forward); in
  `providers/codex-app-server-agent.ts`, the clearing line of
  `CodexAppServerAgentSession.releaseForegroundTurn` (`this.activeForegroundTurnId = null`) and
  `CodexAppServerAgentSession.interrupt` (its `interruptWithoutIdentifiedTurn` call);
  `ControlledInterruptSession.heldForegroundTurnId` in `agent-manager.test.ts`.
- `compact-reserves-turn`: in `providers/codex-app-server-agent.ts`,
  `CodexAppServerAgentSession.flushRootTurnAnnouncementWaiters`, in the return type of
  `CodexAppServerAgentSession.tryHandleOutOfBand` the `startsTurn?: boolean` member and the `run`
  signature beside it, which is only reflowed, and the `announced.cancel()` and
  `await announced.promise` lines of `CodexAppServerAgentSession.executeCompactCommand`.
- `pi-capture-rejection-observed`: the `const result` line of
  `PiRpcAgentSession.waitForExtensionResult` in `providers/pi/agent.ts`.
- `agent-message-raw-body`: in `agent-messages/envelope.ts`, `ENVELOPE_TAG`,
  `ESCAPED_ENVELOPE_TAG`, `RAW_ENVELOPE_TAG`, `escapeEnvelopeTags` and `unescapeEnvelopeTags` (the
  marker sits above `TAG`, the first of them), and `formatAgentMessage` (its `body` and `encoding`
  lines and the template return); the two `body="raw"` expectations of the test "batches retain each
  sender's attachment context and image order" in `agent-messages/delivery.test.ts`.
- `agent-send-interrupt`: `addSendOptions` in `cli/src/commands/agent/send.ts` (the `--behavior`
  help text); in `tools/paseo-tools.ts`, `createToolCatalog`'s `send_agent_prompt` behavior text (the
  `activeTurnBehavior` description, "Default "interrupt": …") and tool summary ("Send a message to
  another agent. The response returns at once. …"); the changed rows of the `it` "$behavior from
  agent-scoped=$agentScoped to a working agent (steering: $steering) is $outcome" in the describe
  "send_agent_prompt MCP tool" of `mcp-server.test.ts`.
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

`airoom/patches` carries upstream tag `v0.18.1` (commit
`57bdc689cc2db3b310e3588cf535137114a317d4`, tag object `d3f4161cb60f5eda671e9f7ab6063aed351d8948`),
merged by its OID. The gate admits it by the release-tag path: `git cherry` marks two commits of
the tag `+`, `062fd4d5a` (both changelogs) and the cut `57bdc689c`, whose only new files are the
five release-metadata paths the gate lists for v0.18.1. The next sync's `PREVIOUS_TARGET` is this
commit.

One behaviour is upstream's, not the fork's: an urgent slash command beside messages still in
their quiet window, sent to a closed agent that is not archived, runs alone ahead of them.

Two tags say "remove after 2027-01-17": `COMPAT(detachedCreate)` in `agent/create-agent/intent.ts`
and `COMPAT(nestedCreateAgentPlacement)` in `agent/tools/paseo-tools.ts`, upstream's only route to
an agent-scoped detached create. A target past that date may delete either; read both before the
merge, and see `detached-arg` for what it must do first.

## The patches

| Patch                                                                       | What it fixes                                                                                 | Upstream                                                                                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`wakeup-each`](#wakeup-each)                                               | a caller hears every finish of a child it owns or created, once each, across restarts         | Discussion [#4669](https://github.com/getpaseo/paseo/discussions/4669) and [its comment](https://github.com/getpaseo/paseo/discussions/4669#discussioncomment-19998841); issues [#6346](https://github.com/getpaseo/paseo/issues/6346) and [#11277](https://github.com/getpaseo/paseo/issues/11277), both closed |
| [`detached-arg`](#detached-arg)                                             | the advertised `create_agent` schema can ask for a detached child                             | Discussion [#4670](https://github.com/getpaseo/paseo/discussions/4670)                                                                                                                                                                                                                                           |
| [`native-tools-injection-independent`](#native-tools-injection-independent) | native Paseo tools survive MCP injection being off                                            | Discussion [#4671](https://github.com/getpaseo/paseo/discussions/4671)                                                                                                                                                                                                                                           |
| [`codex-foreground-release`](#codex-foreground-release)                     | a Codex session's foreground slot is released on every path that ends its turn                | issue [#11316](https://github.com/getpaseo/paseo/issues/11316), open; issue [#3256](https://github.com/getpaseo/paseo/issues/3256) and PR [#4041](https://github.com/getpaseo/paseo/pull/4041), closed                                                                                                           |
| [`pi-capture-rejection-observed`](#pi-capture-rejection-observed)           | a pi capture or rewind prompt that fails cannot crash the daemon worker                       | issue [#11315](https://github.com/getpaseo/paseo/issues/11315), open                                                                                                                                                                                                                                             |
| [`agent-message-raw-body`](#agent-message-raw-body)                         | the receiving model gets an agent sender's bytes, not their XML-escaped form                  | PR [#7523](https://github.com/getpaseo/paseo/pull/7523), issue [#7520](https://github.com/getpaseo/paseo/issues/7520), both open                                                                                                                                                                                 |
| [`agent-send-interrupt`](#agent-send-interrupt)                             | an agent's unflagged send interrupts a running turn                                           | Discussion [#7526](https://github.com/getpaseo/paseo/discussions/7526)                                                                                                                                                                                                                                           |
| [`interrupted-turn-tasks`](#interrupted-turn-tasks)                         | an interrupted Claude turn's shell commands end, its background ones included                 | PR [#7524](https://github.com/getpaseo/paseo/pull/7524), issue [#7521](https://github.com/getpaseo/paseo/issues/7521), both open                                                                                                                                                                                 |
| [`compact-reserves-turn`](#compact-reserves-turn)                           | agent messages queued behind an urgent Codex `/compact` wait for the compaction, not get lost | issue [#11278](https://github.com/getpaseo/paseo/issues/11278), open                                                                                                                                                                                                                                             |

Nine patches, 189 marker sites.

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
  `list_agents`. Its fixture offers the archived record through `listActive`, where v0.17 and
  later read stored records.
- `mcp-server.test.ts`, `an agent's slash command to a closed agent runs out of band after the
agent loads, and starts no turn`: an urgent command to a closed agent that is not archived
  loads it and runs out of band; #10611's rows send to archived agents only.

Upstream CI does not run `agent-mcp.e2e.test.ts` or `mcp-parity.e2e.test.ts` (the server's
`test:integration` list names neither), so a sync runs them by hand. `agent-mcp.e2e.test.ts`
carries no patch, but its offline MCP cases guard the agent MCP route. `mcp-parity.e2e.test.ts`
carries `detached-arg`'s rows; its `list_providers returns providers` timed out at 30 s on the
room's host at v0.14.0 and is upstream's. `connected-hosts/hosts.e2e.test.ts` is in that list and
carries adapted assertions and fork rows; a sync runs it by hand too. See `Sync procedure`.

## wakeup-each

- **What:** a finish subscription in `agent/finish-subscriptions/` whose child the caller owns
  re-arms in place once it settles, instead of being removed, behind a gate whose state its
  stored record keeps as `awaitingTurn: true`. The caller owns a child it is the parent of, or
  one it created itself, detached included. Every other subscription ends as upstream's does, and
  a send with `notifyOnFinish: false` removes the pair's subscription.
  - **Upstream's follow stays as written** (#10864, `internal/following.ts`, untouched): the
    first turn end with pending work sends one `message` notice ("ended its turn but is still
    working"), writes `followingSince` before the send, and the subscription follows the child
    silently until a turn end or a work change with nothing pending sends `finished`, or the
    24-hour limit sends "is still working". The patch layers on what happens once that
    subscription settles. Its follow writes go through the watch's own store wrapper in `run`
    (`followStore`): serialized and abort-checked like every other write of the watch, so a
    cancel or a supersession is never undone by a late follow write, and the follow write also
    clears `awaitingTurn`, because a followed child has ended a turn.
  - **Re-arm.** A delivered `finished`, a delivered limit notice, or a delivered `was closed`,
    of a child that is not archived, re-arms when the child is `owned`; any other outcome, and
    any outcome of a child that is not, keeps upstream's remove-and-stop. The re-arm is one
    serialized, abort-checked `put` of the oldest captured record, without `followingSince` (so
    the limit never runs on a watch that is only idle) and with `awaitingTurn: true` unless a turn
    was observed since the delivered terminal (a kept read, below, that took a terminal after a
    turn counts), then removal of the other captured ids, then a
    fresh `createFollowing` over the re-armed record. The same check runs again once the write has
    landed: a turn observed during the write, or a terminal after a turn that the kept read took
    during it (which consumes the turn, so `turnPending` no longer shows it), opens the stored
    gate through the gate-open write below. The abort check stops a superseded or
    cancelled watch's late write from bringing back a record that `accept` or `cancel` removed.
    Whether a notice re-arms is decided before it is sent, and decided again once the caller has
    taken it, before the write: a watch re-arms only if both read the child as the caller's. A
    limit notice whose watch re-arms
    carries the interim sentence upstream's `message` notice sends ("This is not its final
    reply. You will be notified when it finishes, errors, or needs permission.") in place of
    "This finish subscription has ended", and one whose watch ends keeps upstream's text
    (`continues` in `internal/notification.ts`).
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
  - **The cancel** (`cancel`, called by `send_agent_prompt` with `notifyOnFinish: false`, and
    by the routed send with that destination's `serverId`) runs inside `serialize` before the
    prompt is enqueued. It stops every watch of the caller-child-server group, a following one
    and a registration still pending dispatch included, whose later `accept` then finds nothing
    to revive, and removes the group's stored records. A registration made after it is
    untouched. A notice a watch already enqueued stays in the caller's queue; the aborted watch
    writes no re-arm, follow or gate write afterwards, because each checks the abort inside
    `serialize`. The cancel ends any watch the caller holds on that child, owned or not, a
    creation watch included, so after a notify-off send the caller hears that child's finishes
    again only after its next notify-on send. Because it runs before the enqueue, a notify-off
    send whose enqueue then throws (delivery closing at shutdown, say) has already removed the
    earlier watch, where a create or notify-on send whose dispatch fails keeps its predecessors
    through `reject()`; cancelling at dispatch instead would let the old watch deliver the turn
    the notify-off send itself starts.
  - **The gate** opens on a turn the child runs, whatever started it: a running snapshot, or
    a `turn_started` that carries a `turnId` (`internal/observation-stream.ts`, the top of
    `observeState`). A local observe opens with a synthetic `turn_started` with no `turnId` and
    the current snapshot, so it opens the gate only on a running child; a remote host
    re-fetches the snapshot per event, so the real event's `turnId` opens it after a fast turn.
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
    `archivedAt: null`; a remote child is archived only when its payload says so.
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
  - **Pending work:** a watch that waits for a turn and holds
    no outcome (`watch.awaiting`) is left out of `delegations`, so it counts neither in
    `hasPendingForCaller` (a re-armed watch does not pin its caller, or through the family walk
    the caller's parent, against idle-runtime cleanup) nor in `awaitsDelegates` (a Lead whose
    only watches wait on idle Workers settles as `finished` to its own caller, not "still
    working: agents it is waiting on"). A watch that starts waiting rechecks its caller's
    followers (`recheckCallerOf`), as upstream does for a watch that ends without telling.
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
  idle watch lingers until the child's next terminal or the next restart; a notice enqueued
  before a cancel is still delivered; a record an earlier build of this patch re-armed for a
  child the caller does not own delivers its next turn's terminal once more, then is removed;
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
  - the gate hook sits in `observeState` before the `turn_started` early return and fires on a
    running snapshot or a `turn_started` with a `turnId`, never on an `initializing` snapshot or
    the synthetic open alone;
  - the buffer keeps a queue, not one slot, and a `workChanged` entry never takes a turn's stamp;
  - `run` starts the gate waiting only when every captured record awaits, drops a gated terminal
    of a child that is not archived unless the cycle follows, passes `following` a serialized,
    abort-checked store, re-arms on a delivered `finished`, limit notice or not-archived
    `was closed` of an `owned` child (parent label or creator mark, read from the child as it
    stands through `state()`, before the notice and again once it is taken) through `serialize`
    with an abort check first, clearing `followingSince` and starting a fresh follow, and removes
    on every other outcome;
  - `delegations` skips `watch.awaiting`;
  - `create.ts` and the routed create write the creator mark, and `agent-manager.ts`'s three label
    patches pass through `withoutCreatorMark`;
  - `cancel` runs inside `serialize`, and `send_agent_prompt` calls it, local and routed, for
    `notifyOnFinish: false`;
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
  a rejected gate-open write, two root seats watching each other, a cancel while a notice awaits
  acknowledgement or a re-arm write is in flight, a remote child's creator mark, a watch recovered
  while following, the text of a limit notice that re-arms and of one that ends).
  `internal/observation-stream.airoom.test.ts` drives the gate signal and the queue on the `Host`
  fake. `mcp-server.test.ts`, `send_agent_prompt with notifyOnFinish false`, drives the send tool;
  `finish notices for a child the caller created` drives `create_agent`, `send_agent_prompt` and
  `update_agent` on one daemon (the mark kept through a label edit, a reparent, a detach, another
  agent's send and an import's unarchive, and the mark a routed create writes).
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
  - `finish-subscriptions.test.ts`, #10864's describe: `reports one interim notice, then finished
with the reply of the turn that settles it` (re-armed, no `followingSince`, a third wait,
    nothing pinned) beside `a child the caller does not own is reported once and the watch ends
when it settles`; `stops following at the follow limit and says the child is still working`
    (the notice says the child will be reported, re-armed without `followingSince`, the limit,
    long past, sends nothing more, and the read the limit won over stays the watch's read) beside
    `a child the caller does not own stops being followed at the limit and the watch ends`
    (upstream's ended text).
  - `mcp-server.test.ts`, `tells the parent the child is still working, then reports its
autonomous final reply`: a later autonomous turn of the parent's own child is reported once,
    beside `a child the caller does not own reports nothing for a turn after it settled`.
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

  Rows whose watch the caller does not own are upstream's bytes: `finish-subscriptions.test.ts`'
  `remote finish intent protects its caller through registration, observation and delivery`,
  both rows of `mcp-server.test.ts`' `reports %s permission requests and final completion`, and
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

## native-tools-injection-independent

- **What:** `bootstrap.ts` sets the native Paseo tool catalog's master switch with
  `isNativePaseoToolsEnabled(mcpEnabled)` (`native-tools-gate.ts`) at startup, at the MCP mount
  and in both live field-change handlers (`mcp.enabled`, `mcp.injectIntoAgents`). Upstream
  ties it to MCP injection (`mcpEnabled && mcp.injectIntoAgents !== false`).
- **Why:** the room serves each seat its own caller-scoped MCP server and runs injection off.
  With the catalog tied to injection, `AgentManager.prepareSessionConfig` stores
  `{ enabled: false }` as every new agent's Paseo tool policy, and the caller-scoped server,
  which builds its catalog from that stored policy, serves no tools at all. The per-provider
  `paseoTools` policy is a second gate on top and cannot undo it.
- **Tests:** `native-tools-gate.airoom.test.ts` starts a daemon with injection off and reads the
  launch context of a new agent after each change: at start, after injection is turned on and
  off by a config patch, after `mcp.enabled` is turned off and on by a config reload. A unit row
  keeps an absent `mcp.enabled` enabled, and a read of `bootstrap.ts` checks every switch's
  argument, because the plugin provider runtime's catalog switch has no observable here: a
  behaviour-equivalent re-coupling of that switch alone passes every test.
- **Retire when:** upstream decouples the catalog from injection; delete the marker sites and
  `native-tools-gate.ts`.

## codex-foreground-release

- **What:** the Codex session's single `activeForegroundTurnId` slot
  (`providers/codex-app-server-agent.ts`, with `agent-manager.ts`, `agent-sdk-types.ts` and
  `provider-registry.ts`) is released on every path that ends a foreground turn, and every release wakes the
  `startTurn` waiters through `flushForegroundTurnClearWaiters`. Two kinds of release exist.
  The keyed `releaseForegroundTurn(turnId)` clears the slot only for the turn that owns it,
  flushes the waiters and resolves the pending turn identification; interrupt, dispose and
  force-cancel go through it. The direct clears set the slot to null and flush the waiters in
  place: `handleTurnCompletedNotification` (normal completion, failure or interruption),
  `handleUnexpectedTermination`, the `catch` of `startTurn` (a failed `turn/start` or a
  cancelled start) and `close()`. A sync keeps the flush at every one of them. The fixes:
  - **Teardown wait:** `startTurn` waits up to `FOREGROUND_TEARDOWN_WAIT_MS` for a held slot to
    clear before refusing. A replace reaches `startTurn` milliseconds before the interrupted
    turn's teardown clears the slot, because the manager's force-cancel settles its run record
    first. Every site that clears the slot flushes the waiters; a waiter that times out removes
    itself.
  - **Interrupt:** `interrupt()` splits into `interruptWithoutIdentifiedTurn` and
    `interruptIdentifiedTurn`. The first resolves instead of throwing, matching the Claude and ACP
    providers, and releases the slot it sampled; a throw leaves the manager reading the cancel as
    unacknowledged, so it refuses every later stop and replace. The second releases through the
    keyed path when Codex reports the turn already idle. #7525's interrupted-turn cleanup sweep
    sits inside it.
  - **Dispose:** `disposeClient()` emits `turn_failed` and releases the slot. A failed reconnect
    disposes the client, and a slot held past that refuses every later `startTurn`.
  - **Force-cancel:** after its force-cancel, `cancelAgentRunNow` calls the session's optional
    `releaseForegroundTurn(runTurnId)` before awaiting settlement, because the force-cancel
    settles only the manager's record. The registry facade forwards the method:
    `wrapSessionProvider` enumerates the session surface by hand, so a method it does not forward
    never runs.
- **One section:** the fixes cannot retire one at a time. Interrupt, dispose and force-cancel all
  release through `releaseForegroundTurn`, and the direct clears flush on their own; both flush
  the waiters the teardown wait adds. Without the wait the flushes wake nothing; without the
  releases the wait times out against a turn that never ends.
- **Known limits:** a turn Codex accepted (`turn/start` answered) but never announced
  (`turn/started`) is not released. `interrupt()` first awaits
  `pendingForegroundTurnIdentification.promise` while the foreground turn has no `currentTurnId`
  (upstream's wait); nothing bounds it, since `TURN_START_TIMEOUT_MS` covers only the `turn/start`
  response. `AgentManager.interruptSession` times out after `interruptSessionMs`, reads the
  interrupt as not acknowledged, and `cancelAgentRunNow` returns `refused` (unless the run settled meanwhile) before the force-cancel
  and its release. Stop, replace and reload refuse, and `startTurn` refuses once its wait runs
  out. The slot clears when the turn ends (`turn/completed` or a failure), the client is
  disposed, or the session closes. `interruptWithoutIdentifiedTurn`'s release runs only after
  another path has resolved the identification with null, and each such path in code also
  clears the slot or hands it to a newer turn, which the keyed release leaves alone; no real
  sequence found leaves the sampled slot held there. What holds: the teardown wait, the keyed
  release, the dispose release, and the force-cancel after an acknowledged interrupt, such as an
  identified turn whose run does not settle in time. Issue
  [#11316](https://github.com/getpaseo/paseo/issues/11316) reports the unidentified-turn wait and
  the force-cancel slot on `main`; it does not cover `disposeClient`.
- **Merge shape:** #9931's pending-start handshake (`pendingForegroundStart`) makes an
  `interrupt()` that arrives while `startTurn` is still preparing mark the start cancelled and
  wait for it. The teardown wait tracks `activeForegroundTurnId` only, so a second start that
  overlaps one in flight still refuses, as upstream's does. #11152 (ACP, merged after v0.18.1)
  changes `agent-manager.ts` and its tests: read it against `cancelAgentRunNow` at the next sync.
- **Retire when:** upstream's Codex session releases its foreground slot on a forced cancel, a
  disposed client and an interrupt of an accepted turn it never identified, and a replace waits
  for the teardown. Issue [#3256](https://github.com/getpaseo/paseo/issues/3256) and PR
  [#4041](https://github.com/getpaseo/paseo/pull/4041) closed on 2026-11-28 through #11152, which
  fixes ACP only, so Codex still needs this patch; retire the five fixes together.
- **Tests:** upstream's `codex-app-server-agent.test.ts`, describe `Codex foreground teardown wait
(replace path)` (each way the slot clears wakes a queued `startTurn`; a never-ending turn is
  refused with no waiter kept; a refused `turn/start` frees it), `releases the foreground slot
when the client is disposed`, and beside the interrupt rows `releases the foreground slot when
no turn was ever identified`, `keeps the foreground slot when the turn was identified` and
  `leaves the foreground slot to a newer turn that raced into it`; `agent-manager.test.ts`,
  `cancelAgentRun force-cancel releases the session's foreground slot`; and
  `provider-registry-wrap.test.ts` for the forward. The row `releases the foreground slot when no
turn was ever identified` sets the slot with no pending identification, a state `startTurn`
  never produces; the real sequence is `acknowledges interruption when the accepted turn
terminates before identification`, where the turn ends.

## pi-capture-rejection-observed

- **What:** `waitForExtensionResult` (`providers/pi/agent.ts`) attaches a no-op `catch` to the
  pending extension result before it returns it. Its two callers are `requestEntryCapture`
  (history reads and rewind's capture) and `runPiTreeExtensionCommand` (rewind's `navigateTree`).
- **Why:** each caller starts waiting for the extension result, then awaits
  `runtimeSession.prompt`, and awaits the result only after that. When the prompt rejects,
  nothing awaits the pending result. `close()` rejects it then, and a history read's `finally`
  calls `close()` (#8554), and so does the extension timeout. The daemon worker treats an
  unhandled rejection as fatal: it logs "Unhandled promise rejection — daemon crashing" and
  exits (`daemon-worker.ts`), taking every seat's runtime with it. The `catch` observes the
  rejection, and the `await` that follows still throws when it is reached.
- **Tests:** `providers/pi/agent.test.ts`, describe `PiRpcAgentSession entry capture rejection`:
  `a capture prompt that rejects before a history read leaves no unhandled rejection when the
runtime closes` drives a history-purpose resume whose capture prompt rejects, and asserts that
  the read rejects, that upstream's `finally` closed the runtime once, and that no
  `unhandledRejection` reached the process; `a tree navigation prompt that rejects during a
rewind leaves no unhandled rejection when the runtime closes` does the same for rewind's
  `navigateTree`.
- **Retire when:** upstream observes the pending result from the moment it is created, in
  `waitForExtensionResult` or in both callers, while the prompt is still sent first and each
  caller's `await` still rejects. The extension's command handler, which the prompt itself
  invokes, produces the result, so awaiting the result before the prompt is sent waits until the
  extension timeout. Issue
  [#11315](https://github.com/getpaseo/paseo/issues/11315) reports it, open. PR
  [#4473](https://github.com/getpaseo/paseo/pull/4473) (open) reads pi history without a runtime,
  which retires only the history-read caller; rewind's still needs the observer.

## agent-message-raw-body

- **What:** `formatAgentMessage` (`agent-messages/envelope.ts`) writes the body of every
  agent-sent envelope, `agent-message` and every `agent-notification`, as the sender's bytes,
  and marks the envelope `body="raw"`, after every upstream attribute (`event` included).
  Upstream XML-escapes every body, so the model receives `&lt;sha&gt;` and `&amp;&amp;` and can
  run the entity form as a command.
- **The one escape kept:** only the envelope's own tag can end an envelope or open a second
  one. A raw body turns `<` before `paseo-system` or `/paseo-system`, in any letter case, into
  `&lt;`, and adds one `amp;` to an `&lt;` or `&amp;…lt;` already there. The entities match
  only in lower case, the case the escape writes, so any other spelling is never touched. The
  parser reverses exactly that escape, so every body round-trips byte for byte, and it refuses
  a raw body that carries an unescaped envelope tag. That escape is also what lets
  `parseAgentMessages` split a batch at a literal closing tag.
- **What it leaves alone:** an envelope without `body="raw"` decodes as upstream wrote it, and
  the human send path still quotes a pasted envelope as a fully escaped `user-message`. Every
  reader goes through `parseAgentMessage`; batch parsing, plural and heartbeat projection are
  upstream's. A `change-request-update` envelope (#10148) keeps the full escape and no marker:
  the daemon writes it from a forge, not from an agent sender. Its `source-url` stays an
  XML-escaped attribute.
- **Known limit:** a daemon without this patch reads raw history as XML: a body with a raw
  `<`, `>` or bare `&` falls back to a plain user row without its sender. A cross-host send
  carries no envelope: the receiving daemon formats it (`host-operations/index.ts`,
  `agent-messages/delivery.ts`), so a patched sender to an unpatched receiver gets the
  receiver's escaping, and the limit is only about an unpatched parser reading raw history.
- **Upstream assertions adapted:** `connected-hosts/hosts.e2e.test.ts` (the remote report
  arrives as `REMOTE_REPORT <ready>`) and the two exact envelopes in
  `agent-messages/delivery.test.ts`'s batch case, each with a comment naming the patch.
  `agent-manager.test.ts`'s escaped envelope is a deliberate legacy input and stays.
- **Tests:** `agent-message-raw-body.airoom.test.ts` drives `formatAgentMessage`,
  `parseAgentMessage` and `prepareAgentMessage` through the `agent-messages/index.ts` barrel,
  the same rows as the upstream PR's `agent-prompt.test.ts`, a raw-body row for #10864's
  `event="message"` notice, and a row that keeps a change-request update fully escaped and
  round-trips it.

## agent-send-interrupt

- **What:** an agent's send that names no `activeTurnBehavior` interrupts the recipient's running
  turn. Upstream (#10483) gives an agent sender three behaviours, `queue`, `steer` and
  `interrupt`, and defaults an omitted one to `queue`, which waits for the turn to end. The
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
  and a steered one can be ignored by a turn that goes on to finish its original task.
- **Where the default is decided:** at each sender. The daemon's own default for an omitted
  agent behaviour (`session.ts`'s `agentSenderBehavior`, delivery's enqueue) stays `queue`.
- **What it leaves alone:** sends the daemon makes itself (finish notices and change-request
  updates enqueue as `queue`); top-level sends (the app, the Hub, voice), which default to
  `interrupt` upstream already; raw RPC sends that carry `sourceAgentId`, which keep the
  daemon's `queue`; and the compatibility mapping that reads an older client's `steer` as
  `queue`. `session.ts`'s message-id fingerprint takes the wire value, so the fork CLI's send
  fingerprints as `interrupt`.
- **What a sender sees:** an unflagged send to a running agent replaces its turn at once, after
  any messages the sender queued before it, in the same prompt. `queue` waits for the turn to
  end; `steer` joins a turn whose provider can take it and otherwise interrupts, and a steer
  the provider has not read is lost if the turn ends first. The receipt reports admission; the
  recipient's later output is what shows it acted.
- **Known limits:** an upstream `paseo` CLI on a seat's `PATH` queues: a v0.17.2 or later CLI
  sends no field, and an older one sends `steer`, which the daemon reads as `queue`. An
  unflagged send to a compacting Claude seat interrupts, and Claude's interrupt cancels the
  compaction; upstream's `steer` would have waited for it.
- **Rollout requirement:** a connected destination daemon must be at v0.17.4 or later, the
  first tag carrying #10611 (`git tag --contains 309a44c48`). The `serverId` route sends an
  agent's omitted behaviour as an explicit `interrupt`, and an older destination (stock
  v0.17.3, issue [#10598](https://github.com/getpaseo/paseo/issues/10598)) acknowledges an
  urgent send to an archived agent and never starts its turn.
- **Tests:** the agent-scoped rows of upstream's `send_agent_prompt` behaviour matrix in
  `mcp-server.test.ts` (the two omitted rows expect an applied interrupt and a new turn, with
  an explicit `queue` row for waiting); the same file's idle-guidance row and queued-dispatch
  acknowledgement fixture, which ask for `queue`; the remote table in
  `host-operations/index.airoom.test.ts` (omitted, each explicit value, the source identities,
  and a person's omitted send unset); and the CLI's `send.airoom.test.ts` through
  `createCli().parseAsync` (omitted agent send, each explicit value, a person's omitted send
  unset). An omitted send to an archived agent is the omitted row of `mcp-server.test.ts`'
  `an agent-scoped $behavior send to an archived agent unarchives it and starts its turn`, and
  the remote route's three rows are `hosts.e2e.test.ts`' `remote %s agent send to an archived
agent starts its turn`, both kept from the retired `archived-out-of-band-declines`.
  `daemon-e2e/agent-message-behaviors.test.ts` stays upstream's and checks the scope: a raw
  RPC omission still queues. `skills/paseo/SKILL.md`, `public-docs/cli.md`,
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
  whose prompt is not named yet is taken only while no newer prompt is waiting.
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
  `deliver` hands a batch back only for a busy error, and this one reaches `fail`: every message
  is lost. It hits a closed agent, which the command loads, and an idle open one alike.
- **Why not reclassify the refusal:** a provider error thrown from `startTurn` does not reach
  `deliver` as itself. `ForegroundPromptStart` rejects the dispatch's `started` with a new
  `Error` carrying only the message (`agent-run-state.ts`), so a provider-thrown
  `AgentTurnBusyError` reads as a failure. The manager also records the prompt rejected and a
  failed turn on the way. The reservation keeps the batch from being started at all.
- **The wake-up:** none of the patch's own on the success path. The announced turn takes over
  the reserved run (`trackAutonomousRun` returns it), and the turn's end settles it and emits
  the agent's idle state, as for any turn an agent starts on its own. Delivery's `subscribe`
  hears that state, and its 2 s retry polls while the batch waits. When no turn was announced,
  the handler's end releases the reservation after draining the session's events and emits
  the idle state itself.
- **Known limits:** a Codex that announces nothing within 10 s is read idle again, and a batch
  started before the late announcement is refused and lost, as upstream. Codex's handler holds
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
- **Retire when:** upstream keeps a waiting batch that a running compaction refuses: it counts
  the compaction as a run from the command's acceptance, or retries a `turn/start` the
  compaction refused once the compaction ends. Issue
  [#11278](https://github.com/getpaseo/paseo/issues/11278) asks for it; it is open, labelled p1
  and needs-maintainer. The bot reproduced the loss on v0.18.1 and on `main` only when it delayed
  Codex's turn notifications by 1.5 s; with normal timing on `main`, compaction finished and both
  messages arrived. It leaves open how Paseo tracks an accepted compaction before Codex announces
  its turn, and what Stop does in that interval.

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
# sync" (v0.18.1 for the next one). Set A diffs from it, not from BASE: a tag cut from another
# release branch than the last target makes BASE older than that target, and the diff then
# carries the previous release branch's own commits, files no patch owns.
PREVIOUS_TARGET=57bdc689cc2db3b310e3588cf535137114a317d4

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
  git cat-file -p "$T:$F/$f" | grep -nE 'AIROOM-PATCH\(wakeup-each\)|awaitingTurn|followingSince|followStore|turnObserved|turnPending|turn_started|terminals\.|workChanged|childArchived|watch\.awaiting|serialize\(|signal\.aborted\) return|owned\(|rearms\(|childNow|current|cancel'
done
git cat-file -p "$T:packages/server/src/server/bootstrap.ts" | grep -nE 'childArchived|finishSubscriptions\.close|agentMessages\.close'
```

Read the control flow around the lines it prints against _Re-applying_ in `wakeup-each`.

The marker manifest on this branch, which the gate must reproduce unless a patch changed:

```
104 wakeup-each
 31 codex-foreground-release
 16 interrupted-turn-tasks
 14 compact-reserves-turn
  9 agent-send-interrupt
  6 native-tools-injection-independent
  5 agent-message-raw-body
  2 pi-capture-rejection-observed
  2 detached-arg
```

189 sites under 9 names.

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
# tmpfs or local speech models. Never call vitest any other way here.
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
    ./node_modules/.bin/vitest run "$@"
}

# Server files run from packages/server, under the server's own vitest config (globals,
# its setup env, a 30 s test timeout), as its npm test scripts do: run from the root,
# agent-manager.test.ts does not load (`describe is not defined`).
cd packages/server
# The fork's own files first: the cheapest signal.
vt src/server/agent/create-agent/create.airoom.test.ts
vt src/server/agent/finish-subscriptions/finish-subscriptions.airoom.test.ts
vt src/server/agent/finish-subscriptions/internal/observation-stream.airoom.test.ts
vt src/server/native-tools-gate.airoom.test.ts
vt src/server/agent/agent-message-raw-body.airoom.test.ts
vt src/server/agent/host-operations/index.airoom.test.ts
vt src/server/agent/providers/claude/agent.interrupted-turn-tasks.airoom.test.ts
# Upstream's suites for patched files: where a patch contradicting upstream intent shows.
vt src/server/agent/finish-subscriptions/finish-subscriptions.test.ts
vt src/server/agent/finish-subscriptions/internal/observation-stream.test.ts
vt src/server/agent/finish-subscriptions/internal/json-store.test.ts
vt src/server/agent/agent-messages/delivery.test.ts
vt src/server/agent/create-agent/create.test.ts
vt src/server/agent/mcp-server.test.ts
vt src/server/agent/agent-manager.test.ts
vt src/server/agent/provider-registry-wrap.test.ts
vt src/server/agent/providers/codex-app-server-agent.test.ts
vt src/server/agent/providers/codex-interrupted-turn-terminals.test.ts
vt src/server/agent/providers/claude/agent.test.ts
vt src/server/agent/providers/pi/agent.test.ts
vt src/server/schedule/service.test.ts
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

A sync reaches no seat until the room activates it. The room repository (`~/Sites/AI/airoom`)
owns each step, and its `runtime/paseo/README.md` holds the commands; this list gives the
order, which is the safeguard:

1. **Land the sync** by fast-forwarding `airoom/patches` to the reviewed head.
2. **Advance this clone's git HEAD, with the daemon still running.** No `npm` yet: `npm ci`
   replaces `node_modules` under a running daemon. Seats reach this repository's `skills/`
   through membership links into the clone's working tree, so a skill change is live from
   here, before any restart; read it with `git diff --name-only <old-revision>..HEAD --
skills/`, and open no seat until the restart is done.
3. **Merge and publish the room PR** that moves `runtime/paseo/revision.json` to the new head
   and carries the room code the new daemon needs, the recorder's plugin range first.
   `room-seat-preflight` compares this clone's HEAD with `revision.json`, so it passes against
   the daemon still running the old build.
4. **Stop, build, start.** The room's `AGENTS.md` R3 applies before the stop: every active
   schedule targeting a seat the stop closes is dispositioned. Stop through the room
   entrypoint (`paseo-daemon.sh stop`), run `npm ci --ignore-scripts`, `npm run postinstall`,
   `npm run build:server && npm run build:daemon-web-ui`, write the daemon config the new
   build needs (the room's `daemon-config-sync --write`; since v0.14 it carries
   `agents.idleRuntimeCleanup`, which a v0.12 daemon refuses to load, so it is written only
   after the stop), then `paseo-daemon.sh start`.
5. **Read the running version.** `paseo daemon status` and the daemon log's `daemonVersion`
   must name the new release. The preflight in step 3 read HEAD only, so this read is what
   catches a start that served the old build.

The room publishes before the stop, not after it, because the daemon serves whatever
`packages/server/dist` holds at start and loads the room's plugins then: its first start
must find room code that admits it, which a revision bump published after the restart
cannot give.
