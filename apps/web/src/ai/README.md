# Skip-Bo AI Module

## Document Contract

- Purpose: orient contributors inside the AI module and summarize the stable runtime behavior implemented here.
- Audience: contributors and agents changing AI move selection, search, heuristics, or AI-facing delays.
- Source of truth: `computeBestMove.ts`, `lookAheadStrategy.ts`, `discardUtils.ts`, and `aiConfig.ts`.
- When to update: when AI module boundaries, runtime flow, or documented constraints change.

## Files

- `computeBestMove.ts`: public AI entry points — `computeBestMove` (paced, AI seats only, used by the game loop) and `chooseMove` (synchronous, no delays, any seat)
- `aiDifficulty.ts`: the difficulty levels offered in the New Game dialog and their labels
- `suggestMove.ts`: the « Indice » hint — `chooseMove` for the current (human) player at the `hard` profile
- `lookAheadStrategy.ts`: short turn search simulated through the reducer
- `discardUtils.ts`: discard and discard-pile heuristics
- `strategyUtils.ts`: shared helpers for stock pressure, build-pile needs, and card visibility
- `aiConfig.ts`: one `AIProfile` per difficulty (weights, search depth, randomness windows, blunders) and the artificial delays

## Runtime Flow

1. `gameMachine.ts` invokes `computeBestMove` during the AI turn, passing the local game's difficulty.
2. `computeBestMove` waits the artificial delay, then `chooseMove` resolves an already selected card first.
3. Planned build-pile or discard-pile targets are preserved on `selectedCard` so the second step can resolve the intended move.
4. If no card is selected, `lookAheadStrategy.ts` evaluates the next selection.
5. The search simulates real reducer transitions, so it uses the same rule engine as gameplay.

## Stable Constraints

- The AI still acts in two machine ticks when selection and resolution are separate.
- `Skip-Bo` cards are never discarded.
- A playable top stock card is never given up (unless the profile's `overlookStockChance` blunder rolls for that decision — never at `hard`): while one is playable, the search drops discard moves (they end the turn) and plays that would leave it unplayable. A stock `Skip-Bo` does not count toward the Skip-Bo retention bonus.
- Hands are fixed-length arrays with `null` holes.
- Every difficulty only makes legal moves and ends every turn by discarding (or `END_TURN` when no discard is possible).
- AI animations are orchestrated outside this directory by the state machine and animation services.

## Difficulty Profiles

`getAIProfile(difficulty)` returns an `AIProfile`; it is passed explicitly through `chooseMove`, `lookAheadStrategy.ts` and `discardUtils.ts` (no module-level mutable state), so seats at one table could play at different levels. `computeBestMove(state, { difficulty })` defaults to `DEFAULT_AI_DIFFICULTY` (`hard`).

- `hard` is the reference profile — the single profile the app shipped before difficulties existed, unchanged.
- `normal` and `easy` are derived from `hard` by `deriveProfile`: a shallower search, wider random windows (a near-best option is picked among more candidates), opponent-reading weights scaled down (`easy` ignores the opponents entirely), discard-care weights scaled down, and _blunders_.
- Blunders are rolled once per decision and never for a chance of 0, so `hard` consumes exactly the random draws it always did: `overlookStockChance` hides the stock from the search for that decision (stock plays are dropped and the stock-protection rule is lifted), `randomDiscardChance` replaces the chosen discard with any legal non-Skip-Bo discard.
- `__tests__/difficultySimulation.test.ts` plays seeded headless games through the real reducer. The exact parameters and the measured win rates are likely to drift: read `aiConfig.ts` and re-run the simulation rather than copying numbers here.

## Hint (« Indice »)

`suggestMove(state)` runs `chooseMove` at the `hard` profile for the current player, AI or not, on a copy of the state with no selection, and returns the suggested source and destination (or `null`). It never dispatches anything: the UI selects the suggested card through the normal selection path and only highlights the destination.

## Current Limits

- The search models the AI's own turn, not a full minimax opponent tree.
- Opponent awareness focuses on immediate visible threats such as opening an opponent stock card or a top-discard follow-up, not a full hidden-information opponent plan.
- Search depth is intentionally short enough to stay responsive in the browser.

## Related Docs

- [../../../../docs/architecture/source-of-truth.md](../../../../docs/architecture/source-of-truth.md)
- [../../../../docs/architecture/runtime-invariants.md](../../../../docs/architecture/runtime-invariants.md)
- [../../../../docs/backlog/ai-discard-strategy.md](../../../../docs/backlog/ai-discard-strategy.md)
