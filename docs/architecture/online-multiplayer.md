# Online Multiplayer Architecture

## Document Contract

- Purpose: describe how the online multiplayer system is partitioned and why the current architecture works the way it does.
- Audience: contributors and agents changing realtime room lifecycle, view serialization, or the online client flow.
- Source of truth: `packages/skipbo-runtime/src/{hostRuntime,views}.ts` (this repo). The game-agnostic relay server and protocol live in [realtime-infra](https://github.com/klbsjpolp/realtime-infra) (`@klbsjpolp/realtime-core` + `apps/realtime-api`).
- When to update: when authority boundaries, transport model, room flow, or major runtime components change.

## Related Docs

- [source-of-truth.md](source-of-truth.md)
- [runtime-invariants.md](runtime-invariants.md)
- [decision-log.md](decision-log.md)
- [../protocols/realtime-events.md](../protocols/realtime-events.md)
- [../runbooks/opentofu-aws-realtime.md](../runbooks/opentofu-aws-realtime.md)

## Boundaries

- `apps/web` owns the online client runtime, room create/join flows, the **host runtime** when the local seat is host, and client-side animation inferred from views.
- The **game-agnostic relay server** (room lifecycle, seat presence, abstract turn pointer, opaque message forwarding — no game logic) lives in the shared [realtime-infra](https://github.com/klbsjpolp/realtime-infra) repo (`apps/realtime-api`), deployed once and shared by every game.
- `@klbsjpolp/realtime-core` (consumed from npm) owns the generic relay protocol, room/lobby/presence DTOs, and room-code helpers. **No dependency on game-core.**
- `packages/game-core` owns the pure Skip-Bo rules.
- `packages/skipbo-runtime` owns the host-authoritative Skip-Bo runtime: rules application, hidden-information redaction, and per-seat `ClientGameView`. Consumed only by `apps/web`.

## Authority Model

Local AI games are browser-owned. Online rooms are **host-authoritative**:

- The **server** never sees game state. It creates waiting rooms, runs the lobby,
  tracks presence, holds an abstract `currentSeatIndex`, and relays opaque messages.
- The **host** seat (seat 0) runs `SkipboHost`: it owns the full game state, validates
  and applies every move (its own and relayed guest moves), and produces a redacted
  `ClientGameView` for each seat.
- **Guests** send intents (`relay { kind: 'move' }`) and render the views the host relays.
- The server gates a `move` to the current seat and a `view`/control message to the host;
  it does not understand the move. Hidden information never leaves the host unredacted.

Trade-off: the host is trusted (it can cheat). Acceptable for friendly play; a
server-authoritative mode could return later for competitive games. The underlying
decision is recorded in [decision-log.md](decision-log.md).

## Room Lifecycle

- Room creation opens a four-seat private room in `WAITING`; seat `0` is the host.
- `createRoom` carries an opaque `gameId` (default `skipbo`) + `gameConfig`; the server stores them without interpreting them.
- Joining reserves the first open seat while the room is still `WAITING`.
- Presence broadcasts track which reserved seats have authenticated WebSocket connections.
- On `startGame` the server shuffles the connected seats into `activeSeatIndices`, sets the first turn, and broadcasts `gameStarted`. The host then builds the game and pushes the first views.
- Turn order follows the locked active-seat list; the host advances it with `setTurn`.
- Joining reserves the seat for good: the relay counts reserved seats against the capacity, connected or not. The lobby (`listLobbySeats`) therefore lists a reserved seat that is not connected as « Déconnecté », with the host's kick button — hiding it let a seat that never connected fill the room unseen.
- The host disconnecting during `ACTIVE` pauses the game under the disconnect grace. On return, a host that only reconnected keeps the game it holds in memory — normally at least as recent as the stored snapshot, which misses whatever was played while its socket was silently dead — and pushes it out again, turn included. The snapshot carries the host's move count (`HostSnapshotPayload.moveCount`, opaque to the relay); when the stored one has seen more moves, another tab of the same seat played on, and its snapshot wins. A host whose page reloaded rebuilds from its `snapshotRestore` blob. Either way it re-pushes views. A host that reconnects into a room still `ACTIVE` with a game won in memory sends again the statistics record, the rematch room and `endGame` (`replayGameEnd`): any of them may have gone into the dead socket. A guest reconnecting requests a resync from the host, and again until a view comes (spaced out as described under [Resuming And Connection Loss](#resuming-and-connection-loss)); until then its status reads « Reconnexion… », since the relay answering says nothing about the host — unless the relay says the host is away.
- **`endGame` closes the relay.** The server flips the room to `FINISHED` and rejects every subsequent relay (409), so anything the host still owes the guests must be on the wire first. The host therefore holds `endGame` back until it has relayed the end-of-game statistics record (`END_GAME_STATS_GRACE_MS` is the fallback that sends it anyway, so the room always reaches `FINISHED`).

## Resuming And Connection Loss

Players are on phones, often on cellular or sharing one phone's connection. The relay answers no ping, so the client watches for the replies a live connection must produce (`hooks/useOnlineSkipBoGame/connectionLiveness.ts`):

- **The stored session is resumed at boot without asking** (`planInviteBoot`): a reload (iOS dropping a backgrounded tab, a chunk-load recovery, an update applied mid-game) never means the player chose to leave, and « Nouvelle partie » stays one tap away. Only an invite link to another room leaves it on the resume banner, next to the invite dialog. Joining a room this device already sits in — typing its code again — re-enters the stored seat (`resumableSessionFor`) instead of reserving a second one.
- **A socket can die without a `close` event** (a frozen page, a dropped NAT mapping) and still read `OPEN`. The client pings every 25 s to keep carrier NATs open, and drops the socket and reconnects when the page comes back after 5 s or more hidden, when the network comes back (`online`) and on a bfcache restore — after listening 3 s first: whatever the socket buffered while the page was frozen or offline (a final view, the statistics) is delivered then, a guest asks the host for its view, and a socket that delivers anything is kept (none of this in a finished room, which accepts no relay) — and when a guest move's echo has not come back within 8 s (the echo watchdog).
- **A move never stays on screen without having left.** A guest move on a socket that is not open is refused before its optimistic step (and undone if the socket closed in between), with « Connexion perdue : coup annulé » and an immediate reconnect; a move whose echo never comes triggers the reconnect and the host's resync replaces the optimistic view. The status strip says « Reconnexion… » while the local seat is reconnecting mid-game.
- **A refused seat is said so.** When the relay refuses the stored seat at authentication (room gone, seat revoked), the screen shows « Partie introuvable » with a way back home rather than an empty lobby that never connects.
- **The host away is not the guest's own disconnection.** While the relay's presence says the host is gone, a guest stays connected, a move is refused with « L'hôte est déconnecté : attendez son retour. », and no view is asked for; the host's return asks at once. Requests for the host's view that go unanswered are spaced out, doubling from 8 s up to a minute.
- **One tab plays a seat** (`state/sessionClaim.ts`). The relay gives a seat to the last socket that authenticates for it, so two tabs resuming the same seat took it from each other without end. The playing tab keeps a fresh claim in localStorage; a tab that boots while another plays the seat shows the resume banner instead, and a tab whose seat another tab claims stops and says « Partie ouverte ailleurs ». The newest claim wins.
- **A seat left behind is given back.** Leaving a room for another game (« Nouvelle partie », another online room) sends `leaveLobby` before forgetting the stored session, unless another tab plays the seat; « Revanche » leaves a finished room as it is. The stored session is forgotten only if it is still this room's: another tab may since have stored its own.
- **Who is disconnected shows beside their name** on the board (`SeatDisconnectBadge`: an icon and the time left before the relay drops the seat), not in the toolbar, which one label per seat overflowed on a phone.
- Every join, resume, socket open/close/reconnect, lost move and echo timeout is logged to Sentry as `realtime.*` (`monitoring/realtimeLog.ts`), with the seat and a `roomRef` — never a player name, nor the room code, which while the room waits is enough to take a free seat. `roomRef` is a digest of the code and the room's expiry, which every seat shares and outsiders never see.

The decision is recorded as D-011 in [decision-log.md](decision-log.md).

## Invite Links

- A waiting room can be shared as a link, `<origin><BASE_URL>?join=<CODE>` (`apps/web/src/online/inviteLink.ts`); the bare code stays available. `InviteLinkButton` (lobby dialog and status strip) hands the link to `navigator.share` when the platform has one, and copies it to the clipboard otherwise.
- Opening the app with `?join=` never joins on its own: `JoinInviteDialog` asks for one tap, then goes through the same `joinGame` handler as the New Game dialog, so the hard/soft PWA update gates still apply first. An invalid code, an unknown room, or a room that already started is explained in the dialog.
- A link to the room this device already holds a seat in (the stored session) resumes that session instead — joining again would reserve a second seat (`planInviteBoot`).
- The parameter is removed with `history.replaceState` once the player is in a room or dismisses the dialog, but kept while a join is pending, so an update reload triggered by the join still finds it.

## Rematch (« Revanche »)

The relay cannot restart a game in a `FINISHED` room — `endGame` closes the relay for good — so a rematch is played in a **new room**, with no protocol change:

1. When the game ends, the host (which already holds back `endGame` for the stats record) also creates the rematch room over HTTP and announces its code with an opaque `relay { kind: 'event', payload: { rematch: { roomCode } } }` (`createRematchEvent` / `parseRematchEvent` in `packages/skipbo-runtime/src/rematch.ts`). `endGame` waits for both the stats record and the invitation (`createEndGameSignal({ requirements })`), with the same grace-delay fallback (`END_GAME_STATS_GRACE_MS`, 8 s, so a cold-started room creation still makes it; `endGame` leaves as soon as both are met).
2. Guests accept the invitation only from the host seat. Once the room is `FINISHED`, the end-of-game button reads « Revanche » on every seat.
3. Tapping it is the acceptance: the host moves into the room it holds seat 0 in, guests join it by code (`acceptRematch` in `App.tsx`). Each player is readied automatically with their stored name, and the lobby shows who is ready (« Prêt ») against the previous game's player count.
4. The host starts the rematch as soon as every player of the previous game is back and ready; it can also start by hand with whoever is ready. Declining is simply not tapping « Revanche » (or « Quitter le salon » from the new lobby) — once the old room is finished there is no channel left to announce it.

If the room could not be created before the grace delay closed the relay, nobody is told; the host keeps the room for a plain « Rejouer » (a fresh room to share). A rematch room nobody enters expires on the relay 2 h after its creation, like any untouched lobby, and frees its code. A guest who reaches the rematch room before the host is told « En attente de l’hôte » in the lobby: only the host can start, and if it never taps « Revanche » the guests leave by hand. The decision is recorded as D-010 in [decision-log.md](decision-log.md).

## Redaction Model

- Redaction runs **on the host**, per seat, via `serializeClientGameView`.
- Your own hand is sent with faces; opponent hands are fixed-length hidden slots.
- Opponent hand selection exposes only slot-level selection, not identity.
- Opponent stock piles expose only the visible top card; public discard/build piles stay visible.
- Views are viewer-relative: the receiving player is always rendered at `players[0]`.
- The server stores only one opaque host snapshot (for host reconnection) and never a redacted view.

The exact contract lives in [../protocols/realtime-events.md](../protocols/realtime-events.md).

## Client Composition

- `LocalGameBoard` preserves the browser-owned human-vs-AI board shell.
- `OnlineGameBoard` owns the viewer-relative online presentation and room-aware status controls: heads-up for two players, `MultiSeatBoard` (a compact `SeatSummary` per remote seat, shared with local games against several AIs) for 3 or 4.
- `OnlineStatusStrip` is the waiting-room control surface on the play screen; lobby data comes from `presence`. It and `LobbyDialog` carry the invite-link button.
- `JoinInviteDialog` (rendered by `App.tsx`) confirms a `?join=` invite link.
- Host and guest share one rendering path (`ingestView`); online animations are inferred from successive `ClientGameView` diffs.
- Guests apply moves optimistically and the host echoes one authoritative view per move. Echoes that predate a newer in-flight local move (fast select→play, drag-and-drop) are stale and are skipped, not rendered — otherwise they would briefly revert the optimistic play and be mis-inferred as a draw animation.

## Runtime Topology

The production stack is intentionally small (and unchanged by the relay model):

- HTTP API Gateway for room creation and join
- WebSocket API Gateway for live updates
- Lambda handlers for create, join, connect, disconnect, and message handling
- DynamoDB for room state (now opaque to the server) and active connections
- CloudWatch and Sentry for monitoring

A pure relay `move`/`event`/`view` does not write DynamoDB. This stack remains the
right fit for turn-based play; a persistent-connection tier would only be warranted
for high-frequency real-time games. Operational steps live in
[../runbooks/opentofu-aws-realtime.md](../runbooks/opentofu-aws-realtime.md).
