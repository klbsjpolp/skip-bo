# Change Checklists

## Document Contract

- Purpose: provide procedural checklists and validation rules for common change zones in this repo.
- Audience: contributors and agents preparing or reviewing a code change.
- Source of truth: the owning code and tests referenced from [../architecture/source-of-truth.md](../architecture/source-of-truth.md); this doc defines the expected validation workflow.
- When to update: when test ownership, validation commands, or change zones move.

## Validation Decision Tree

- If the change touches reducer legality or card rules, update `packages/game-core/tests` first.
- If that same change also affects turn flow, draws, animation gating, or `currentPlayerIndex` progression, update `apps/web/src/state/__tests__` too.
- If the change touches AI scoring, search, selection planning, or discard heuristics, update `apps/web/src/ai/__tests__`.
- If the change touches rendered gameplay behavior, run `pnpm test:e2e`.
- If the change affects shared board layout, fixture-visible UI, `.player-area`, `.center-area`, or the `ready-human` fixture, run `pnpm --filter @skipbo/web exec playwright test tests/ui/theme-contract.spec.ts --project=chromium-desktop`.
- If the UI change is intentional and screenshot diffs are expected, run `pnpm test:visual:update` (Linux-only baselines: `pnpm test:visual:update:docker` from a Mac; see [`apps/web/src/themes/README.md` §8](../../apps/web/src/themes/README.md#8-visual-regression-workflow)) and keep the snapshot updates in the same change.
- The relay protocol, room codes, and room lifecycle live in [realtime-infra](https://github.com/klbsjpolp/realtime-infra) — change them there. If a change touches Skip-Bo redaction or move rules, update `packages/skipbo-runtime/tests`.
- If the change touches the flying card (`AnimatedCard`, the `animated-card` pieces in `styles/card.css`, `utils/cardFlip.ts`, or a theme's `--card-edge-color` / `--card-thickness` / the `clip-path` that cuts its cards), run `pnpm --filter @skipbo/web exec playwright test tests/ui/card-flip-geometry.spec.ts`. It is the only spec that looks at a card in flight. Run both projects: each measures a flight under 600ms, whose flip is stretched to the minimum, and one over, on its own layout. A change to a theme's `--card-edge-color` or `--card-thickness` is also restated in `tests/ui/helpers.ts` and checked by `pnpm --filter @skipbo/web exec playwright test tests/ui/theme-contract.spec.ts` (both projects: the thickness differs on each side of `lg`).
- If the change touches the frontend deploy workflow, verify `.github/workflows/deploy.yml` and the web build.

## Gameplay Checklist

- Inspect `packages/game-core/src/state/gameReducer.ts`, `packages/game-core/src/lib/validators.ts`, and `packages/game-core/src/state/initialGameState.ts`.
- Update `packages/game-core/tests`.
- Update `apps/web/src/state/__tests__` if turn flow or browser-owned orchestration changed.
- Update [../architecture/runtime-invariants.md](../architecture/runtime-invariants.md) if a cross-cutting rule changed.
- Update protocol docs too if the same rule is enforced online.

## AI Checklist

- Inspect `apps/web/src/ai/computeBestMove.ts`, `apps/web/src/ai/lookAheadStrategy.ts`, `apps/web/src/ai/discardUtils.ts`, and `apps/web/src/ai/aiConfig.ts`.
- Update `apps/web/src/ai/__tests__`.
- Update state tests too if the AI change depends on reducer sequencing or selection persistence.
- Update [../../apps/web/src/ai/README.md](../../apps/web/src/ai/README.md) when runtime behavior or module boundaries changed.
- Update [../backlog/ai-discard-strategy.md](../backlog/ai-discard-strategy.md) only when future-work hypotheses changed.

## UI And Animation Checklist

- Inspect the relevant components, hooks, services, and fixtures.
- Update component tests when interaction or rendering behavior changed.
- Run `pnpm test:e2e` for visible behavior changes.
- Run the desktop theme-contract suite for shared board or fixture-visible layout changes.
- Refresh visual baselines with `pnpm test:visual:update` (Linux-only baselines: `pnpm test:visual:update:docker` from a Mac; see [`apps/web/src/themes/README.md` §8](../../apps/web/src/themes/README.md#8-visual-regression-workflow)) when the visual change is intentional.
- Update [../architecture/runtime-invariants.md](../architecture/runtime-invariants.md) if player-order or animation ownership assumptions changed.
- Adding a child to a pile container (`.discard-pile-stack`, `.build-pile`) can retarget structural CSS that identifies the pile's cards — scope those selectors to `.card` and run the full `pnpm test:visual`, not just theme-contract.
- A card in flight is invisible to every other check: the Playwright helpers inject `tests/ui/stable-screenshot.css`, which hides `.animated-card`, screenshots are fixture-only, and jsdom has no Web Animations API. Keep flight maths in `apps/web/src/utils/cardFlip.ts` (pure, unit-tested) and cover what only a browser can show in `tests/ui/card-flip-geometry.spec.ts`. The structural rules for the pieces of the flying card are in [../../apps/web/src/themes/README.md](../../apps/web/src/themes/README.md) §5.2.
- New board input paths belong in the pure resolvers (`src/game/pileIntents.ts` for what a pile press means, `src/game/keyboardActions.ts` for the key-to-pile mapping) so they clear `codecov/patch` without a render test, and must go through the existing `selectCard` → `playCard`/`discardCard` callbacks rather than dispatching directly.
- Changing what pressing a pile does means changing `resolvePileIntent` only. A new input method translates its event into a `PilePressTarget` and performs the returned `BoardIntent`; it must not restate the select / deselect / discard rules — restating them per input method is exactly how the click and keyboard paths drifted before.

## Realtime Protocol Checklist

The generic relay protocol and server live in [realtime-infra](https://github.com/klbsjpolp/realtime-infra) — change them there. In this repo:

- Inspect `packages/skipbo-runtime/src/{hostRuntime,views,actionSchema}.ts` (host runtime, redaction, and the Skip-Bo move payload).
- Update `packages/skipbo-runtime/tests`.
- Bump the `@klbsjpolp/realtime-core` dependency if the protocol changed upstream.
- Update [../architecture/online-multiplayer.md](../architecture/online-multiplayer.md) if authority boundaries, relay flow, or redaction responsibilities changed.
- Smoke-test with two browser sessions when end-to-end online behavior changed.

## Frontend Deploy Checklist

- Inspect `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and any touched package scripts.
- The deploy workflow ships the web app to GitHub Pages only; the backend deploys from realtime-infra.
- Update [../monitoring/SENTRY_AWS_INTEGRATION.md](../monitoring/SENTRY_AWS_INTEGRATION.md) if web Sentry wiring changed.
- Update the decision log if the deployment topology or operating model changed.

## Release Notes Trigger

If the change alters user-visible gameplay, online product shape, deployment expectations, or supported contributor workflow, update the relevant human-facing docs in the same change rather than relying on the changelog later.
