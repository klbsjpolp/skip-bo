# Online Multiplayer UI Plan

## Document Contract

- Purpose: capture the current proposal for expanding online multiplayer UI beyond the existing two-player layout.
- Audience: contributors changing the online client, status strip, protocol, or room lifecycle.
- Source of truth: none for runtime behavior; current implementation still lives in code and stable docs.
- When to update: when the proposal changes, a phase lands, or accepted parts graduate into stable docs.

## Current Behavior

- Local games are human vs 1 to 3 AIs: one AI keeps the heads-up board, 2 or 3 AIs use the multi-seat board.
- Online games with two players reuse the heads-up board; 3 or 4 players use the same multi-seat board (`MultiSeatBoard`, compact `SeatSummary` per remote seat).
- The existing online status strip is the only always-visible room control surface on the play screen.

Related stable docs:

- [../architecture/online-multiplayer.md](../architecture/online-multiplayer.md)
- [../architecture/runtime-invariants.md](../architecture/runtime-invariants.md)

## Accepted Direction

- Do not add a separate lobby screen.
- Creating an online room should create a room that can accept up to three additional players.
- The current top status component should grow into the waiting-room control surface.
- The host should see a `Démarrer` action that becomes available once at least one other player is connected.
- Starting the game should lock the active seats to the players currently connected.
- Online and local should use separate board-shell components even when a two-player online game resembles local heads-up play.

## Mobile Layout Rule

On mobile, public information stays visible at all times:

- every player's stock top card
- every player's stock count
- the top card of all four discard piles for every player
- the shared center table

Only private information should collapse:

- the local hand can live in an expandable drawer
- remote player detail beyond the public piles can be compact or expandable

## Board Architecture

- `LocalGameBoard` keeps the heads-up presentation for one AI and switches to `MultiSeatBoard` for 2 or 3 AIs.
- `OnlineGameBoard` keeps the heads-up presentation for two players and switches to `MultiSeatBoard` for 3 or 4 (viewer-relative: the local player is `players[0]`, remote seats follow in turn order).
- `MultiSeatBoard` and `SeatSummary` are shared by both shells; seat ordering, names and the fold rule live in `apps/web/src/game/seatLayout.ts`.
- Shared pile and card primitives should remain reusable across both shells.

## Proposed Phases

1. Non-destructive groundwork
   - status: landed
   - split local and online board shells
   - make the online status strip seat-count aware
2. Room and protocol changes
   - status: landed
   - support four joinable seats
   - add a host-triggered start action
   - keep waiting/start authority on the server
3. Online board layout
   - status: landed
   - compact public seat summaries for all players (`SeatSummary`: stock top card and count, the top of all four discard piles, hand backs and count)
   - sticky local public piles on mobile (`.multi-seat-board .local-seat`)
   - fold only the local hand (phones, while another seat plays; never on the local turn)
4. Online animations
   - status: landed
   - flights are routed by `.player-area[data-player-index]` to whichever seat moved, and scale to the compact seat's card zoom (`getCardZoom`)
