# Architecture Decision Log

## Document Contract

- Purpose: record the repo's lightweight architectural decisions so they are easier to preserve or revisit.
- Audience: contributors and agents changing product shape, runtime boundaries, or deploy topology.
- Source of truth: the accepted decisions recorded here plus the owning code and docs linked from each entry.
- When to update: when a structural decision is added, replaced, or intentionally reversed.

Dates below are record dates for the log, not guaranteed original implementation dates.

## D-001: Offline-First Shell

- Status: accepted
- Recorded: 2026-04-06
- Decision: the app opens into local play against AI instead of a lobby-first shell.
- Why: local play is the fastest path to value and keeps the core game usable without backend availability.
- Implications: onboarding and README copy should treat online play as an additional capability, not the default shell.
- Related docs: [../../README.md](../../README.md), [online-multiplayer.md](online-multiplayer.md)

## D-002: Online Rooms Are Server-Authoritative

- Status: superseded
- Recorded: 2026-04-06
- Decision: the server owned shuffling, dealing, turn validation, and accepted-state progression for online rooms.
- Why: it prevented client divergence and reduced trust in browser-local state.
- Implications: kept for historical context only. See D-007 for the current host-authoritative relay model.
- Related docs: [online-multiplayer.md](online-multiplayer.md), [../protocols/realtime-events.md](../protocols/realtime-events.md)

## D-003: Snapshot Sync Over Delta Replay

- Status: accepted
- Recorded: 2026-04-06
- Decision: online clients receive fresh redacted views after accepted moves instead of replaying deltas.
- Why: view sync simplifies correctness, redaction, and reconnect behavior at the current scale.
- Implications: animation logic must infer motion from state diffs between successive views. Under D-007 the host (not the server) produces these redacted views; the server-stored snapshot is now an opaque host-reconnection blob, not a per-client contract surface.
- Related docs: [online-multiplayer.md](online-multiplayer.md), [../protocols/realtime-events.md](../protocols/realtime-events.md)

## D-004: Private Room-Code Join, No Lobby Or Matchmaking

- Status: superseded
- Recorded: 2026-04-06
- Decision: online games were originally private two-player rooms joined by room code rather than a public lobby or matchmaking system.
- Why: it kept scope and operating complexity small while still enabling real-time multiplayer.
- Implications: kept for historical context only. See D-006 for the current room model.
- Related docs: [../../README.md](../../README.md), [online-multiplayer.md](online-multiplayer.md)

## D-005: Single Advanced AI Profile

- Status: superseded
- Recorded: 2026-04-06
- Decision: the app shipped one advanced AI profile and no user-facing difficulty selector.
- Why: one maintained profile simplifies testing, tuning, and documentation.
- Implications: kept for historical context only. See D-009 for the current difficulty model.
- Related docs: [../../apps/web/src/ai/README.md](../../apps/web/src/ai/README.md), [../backlog/ai-discard-strategy.md](../backlog/ai-discard-strategy.md)

## D-006: Four-Seat Rooms With In-Screen Waiting State

- Status: accepted
- Recorded: 2026-04-10
- Decision: online rooms now open as private four-seat waiting rooms joined by room code, with host-controlled start from the main play screen.
- Why: it keeps the product free of a separate lobby route while allowing 2, 3, or 4 human players to share the same room flow.
- Implications: room creation no longer implies an immediate active game, the status strip is the waiting-room control surface, and the server must lock active seats when the host starts.
- Related docs: [../../README.md](../../README.md), [online-multiplayer.md](online-multiplayer.md), [../protocols/realtime-events.md](../protocols/realtime-events.md)

## D-007: Host-Authoritative Relay (Server Is Game-Agnostic)

- Status: accepted
- Recorded: 2026-06-04
- Supersedes: D-002
- Decision: the server is a game-agnostic relay — it manages rooms, seats, lobby, presence, and an abstract turn pointer (`currentSeatIndex`), and forwards opaque messages between seats. The host seat (seat 0) runs the game (`@skipbo/skipbo-runtime`), validates moves, and produces the redacted per-seat `ClientGameView`. Guests send intents and render the views the host relays.
- Why: it lets the same backend host any turn-based waiting-room game without redeploying game logic, and removes game-core from the server. Trust shifts to the host (acceptable for friendly play; a server-authoritative mode can return for competitive use).
- Implications: `PROTOCOL_VERSION = 2` (v1 clients rejected at `auth`); the server stores a single opaque host snapshot for host reconnection only; guests resync from the host; hidden-information redaction happens on the host, never the server. Code moved into `packages/realtime-core` (generic protocol/DTOs) and `packages/skipbo-runtime` (Skip-Bo rules + redaction); `packages/multiplayer-protocol` was removed.
- Related docs: [online-multiplayer.md](online-multiplayer.md), [../protocols/realtime-events.md](../protocols/realtime-events.md), [source-of-truth.md](source-of-truth.md)

## D-008: Drawn Cards Are Read From The Reducer's Result

- Status: accepted
- Recorded: 2026-12-03
- Decision: draw animations show the cards the reducer actually dealt, read from the post-move state at the planned hand slots. Refill plans (`planHandRefill`, `planPostPlayRefill`, `planStartOfTurnDraw`) only say _where_ cards land and _whether_ a Remélange (see [GLOSSARY.md](../../GLOSSARY.md)) happens; they never predict _which_ cards, and they never shuffle.
- Why: the reducer shuffles the Retrait into the Pioche with its own randomness. A plan that shuffled its own copy animated different cards from the ones dealt, so the human player could see one card fly into the hand and another one land. The alternative, carrying the shuffled order inside the action, would put randomness computed outside the reducer into game-core actions and the host runtime.
- Implications: local callers apply the move first (or compute the next state themselves) and animate from it, exactly like the online path already infers draws from successive views (D-003). The local machine's draw and bot actors return the next state they animated, so the reducer runs once per move.
- Related docs: [runtime-invariants.md](runtime-invariants.md), [online-multiplayer.md](online-multiplayer.md)

## D-009: AI Difficulties Derived From One Reference Profile

- Status: accepted
- Recorded: 2026-12-11
- Supersedes: D-005
- Decision: local games offer three AI difficulties (Facile, Normal, Difficile). `hard` is the former single profile, unchanged, and the default; `normal` and `easy` are derived from it in `aiConfig.ts` (shallower search, wider random windows, scaled-down weights, per-decision blunders) rather than tuned independently. The profile is passed explicitly through the search, never held in module state.
- Why: beginners could not beat the only profile, but three hand-tuned profiles would triple the tuning and testing D-005 avoided. Deriving keeps one profile to tune; a seeded headless simulation (`apps/web/src/ai/__tests__/difficultySimulation.test.ts`) guards the ordering. Defaulting to `hard` keeps existing players' experience unchanged.
- Implications: retuning `hard` moves every difficulty. Blunders must stay legal (no illegal move, no stalled turn, no Skip-Bo discard) and must not consume random draws at a chance of 0, so `hard` stays reproducible under the existing tests.
- Related docs: [../../apps/web/src/ai/README.md](../../apps/web/src/ai/README.md), [../backlog/ai-discard-strategy.md](../backlog/ai-discard-strategy.md)

## D-010: Online Rematch Moves Everyone To A New Room

- Status: accepted
- Recorded: 2026-12-11
- Decision: an online rematch (« Revanche ») is played in a new room. When the game ends, the host creates that room and announces its code to the other seats with an opaque Skip-Bo relay event (`{ rematch: { roomCode } }`) before releasing `endGame`; each player accepts by tapping « Revanche » (the host moves into its seat-0 session, guests join by code), is readied automatically, and the host starts once every previous player is back and ready.
- Why: the relay protocol closes a room on `endGame` (every later relay is rejected) and offers no way to reset a `FINISHED` room, and the protocol lives in the shared realtime-infra repo. Provisioning the next room up front is the only moment the host can still reach the guests, and it needs no protocol or server change. The alternatives — keeping the room `ACTIVE` until everyone decides, or a server-side "restart" message — would either distort the room lifecycle or require a realtime-infra release.
- Implications: every finished online game creates one extra room. When nobody accepts, it expires 2 h after its creation (the relay's `WAITING` TTL since realtime-infra#55; it used to be 24 h plus DynamoDB's purge lag), and its code is free again from that moment: codes are 3 letters shared by every game on the relay. `endGame` now waits for two requirements (stats record and rematch invitation), still bounded by the grace delay. Declines cannot be announced (the old relay is closed): a player who does not tap « Revanche » just never shows up in the new lobby, and the host can start by hand with whoever is ready. Conversely a host that never taps « Revanche » leaves early guests waiting in a room only it can start; the lobby says so and they leave by hand. The grace delay went from 3 s to 8 s so a cold-started `POST /rooms` still gets announced.
- Related docs: [online-multiplayer.md](online-multiplayer.md), [../protocols/realtime-events.md](../protocols/realtime-events.md)

## D-011: Online Seats Survive Reloads And Silent Disconnections

- Status: accepted
- Recorded: 2026-12-21
- Decision: the stored online session is resumed at boot without asking, and joining a room this device already sits in re-enters that seat. The lobby lists reserved seats that are not connected. The client detects a dead connection on its own — reconnecting on return to the foreground, on the network coming back, and when a guest move's echo does not come back in time — and never leaves a move on screen that was not sent. A host that only reconnected keeps its in-memory game over the stored snapshot, unless the snapshot has seen more moves.
- Why: a four-player game on phones sharing one cellular connection fell apart. A guest whose page reloaded in the lobby typed the code again and reserved a second seat; the first stayed reserved, never connected, filled the room, and was hidden from everyone. During play, sockets died without a `close` event: players kept seeing their moves applied (optimistic, never sent) while the others never received them. The relay answers no ping and lives in the shared realtime-infra repo, so a server pong would need a protocol release; the replies the protocol already guarantees (one echo view per guest move) give a liveness signal without one.
- Implications: a page that was hidden 5 s or more reconnects on return (a presence blip for the others), and a guest whose host does not answer a move within 8 s reconnects and resyncs. The host has no echo to watch: it relies on the foreground and network triggers and on a failed send, and re-pushes its whole state on reconnect. The ping went from 4 minutes to 25 s (one message per seat per 25 s on the relay). « Nouvelle partie » is how a player leaves a stored session; the resume banner only remains next to an invite link to another room.
- Related docs: [online-multiplayer.md](online-multiplayer.md)
