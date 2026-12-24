# Runtime Invariants

## Document Contract

- Purpose: centralize the gameplay and runtime invariants that cross-cut multiple parts of the repo.
- Audience: contributors and agents changing reducer logic, turn flow, AI behavior, animations, or online state handling.
- Source of truth: the code files named in [source-of-truth.md](source-of-truth.md); this doc is the canonical narrative summary of invariants they implement.
- When to update: when an invariant changes, a new cross-cutting invariant appears, or an item moves between durable and likely-to-drift categories.

## Durable Invariants

- In a local game the human seats come first (`players[0]`, then any human opponent) and the AI seats follow, for 2 to 4 seats in all.
- With several humans on one device (pass-and-play), the machine's state keeps its seat order and the board draws a view rotated around the human using the device (`apps/web/src/game/passAndPlay.ts`), so the local seat is still index `0` of what is rendered. Animations are given seats in that rotated order.
- In pass-and-play, a human's hand stays face down until they reveal it, and is face down again as soon as their turn ends. The start-of-turn draw waits for the reveal, and nobody may act between a discard and the next reveal.
- The UI renders the remote seats first (the AI area heads-up, one compact seat summary per remote seat on tables of 3 or 4, in turn order from the local seat) and the local area last, so DOM order does not match state order. Animations find a seat by `.player-area[data-player-index]`, never by position.
- On tables of 3 or 4, a turn that ends on another AI seat starts that seat's turn with its own draw (the local machine re-enters its draw state when `currentPlayerIndex` changes during a bot turn).
- Hands are fixed-length arrays. Empty slots are represented by `null`, and removing a hand card means writing `null` rather than splicing the array.
- Most card interactions are two-step: `SELECT_CARD`, then `PLAY_CARD` or `DISCARD_CARD`.
- `selectedCard` can carry `plannedBuildPileIndex` and `plannedDiscardPileIndex`, and AI flow depends on those planned targets surviving between selection and resolution.
- `Skip-Bo` cards can be played as wildcards and may also be discarded to a discard pile (per official Skip-Bo rules).
- Completed build piles move into `completedBuildPiles` and are reshuffled back into `deck` when more draw cards are needed.
- Start-of-turn draws belong to the turn boundary, not to `END_TURN`/`DISCARD_CARD` (those only flip `currentPlayerIndex`). The rule is owned by `planStartOfTurnDraw` in `packages/game-core/src/lib/turnFlow.ts`; the local machine's draw service and the online runtime's `applyOnlineAction` both delegate to it.
- Online rooms are host-authoritative. The server relays opaque messages and never sees game state; the host seat owns the game and redacts hidden information, relaying a `ClientGameView` per seat.
- Online client views are viewer-relative. In online mode the receiving player is rendered at index `0` even though seat order is preserved separately.
- Online active turn order is locked from the connected seats present when the host starts the room.

## Current Implementation Details

These are true today and matter operationally, but they are easier to change than the durable invariants above:

- Game status messages are semantic codes (`GameMessage` in `packages/game-core/src/types/index.ts`); the French strings are rendered only in `apps/web/src/game/gameMessages.ts`.
- Human play and discard animations are kicked off from `apps/web/src/hooks/useSkipBoGame.ts`.
- All animation effects run through the explicit `AnimationDriver` (`apps/web/src/services/animationDriver.ts`), created by `CardAnimationProvider` and injected into the turn machine (actor input) and the online view ingestion — there are no module-global animation slots.
- Online opponent animations are inferred from snapshot-to-snapshot diffs in `apps/web/src/hooks/useOnlineSkipBoGame.ts`.
- A compact seat summary draws its piles at a CSS `zoom` declared as `--seat-card-zoom` (`styles/layout.css`); flights to and from it read that value (`getCardZoom` in `apps/web/src/utils/cardPositions.ts`) to leave or land at its size (`startScale` / `endScale` on the animation).

## Likely To Drift

Do not rely on these without checking the code:

- exact state-machine phase names and intermediate service names
- exact animation timing constants
- exact AI search depth, weights, and delays
- exact CSS selectors and container structure beyond the player-order invariant
- exact workflow filenames and secret names

## Usage Rule

When another doc needs one of these invariants, link back here instead of rephrasing it unless a short reminder is necessary for a procedural checklist.
