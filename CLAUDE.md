# CLAUDE.md

Guidance for Claude Code in this repository.

## Overview

Skip-Bo is a PNPM workspace monorepo:

- **Frontend:** React/Vite PWA — [`apps/web`](apps/web/CLAUDE.md)
- **Shared packages:** Skip-Bo rules — [`packages/game-core`](packages/game-core/CLAUDE.md) · Host-authoritative Skip-Bo runtime — [`packages/skipbo-runtime`](packages/skipbo-runtime/CLAUDE.md)

The **game-agnostic realtime backend** (the relay protocol package `@klbsjpolp/realtime-core` and the AWS Lambda + DynamoDB relay server) lives in a separate repo, [`klbsjpolp/realtime-infra`](https://github.com/klbsjpolp/realtime-infra), and is shared with other games. Skip-Bo consumes `@klbsjpolp/realtime-core` from npm and connects to the deployed server via `VITE_SKIPBO_API_URL`.

Online play is **host-authoritative**: the server only relays opaque messages between seats and tracks an abstract turn; the host client (seat 0) runs the game and redacts hidden information. See [`docs/architecture/online-multiplayer.md`](docs/architecture/online-multiplayer.md).

## Commands

```bash
pnpm install     # Install all workspace deps
pnpm dev         # Vite dev server (http://localhost:5173)
pnpm build       # Build all packages in dependency order
pnpm lint        # format:check, then ESLint across all packages (max-warnings 0)
                 # run `pnpm format` first — a lint failure is often just formatting
pnpm typecheck   # tsc --noEmit across all packages
pnpm test        # Vitest unit tests across all packages
pnpm test:e2e    # Playwright E2E tests
pnpm test:visual # Visual regression tests (Linux only; skipped on macOS)
pnpm test:visual:docker        # same, in the Playwright Linux image (from a Mac)
pnpm test:visual:update:docker # regenerate the Linux baselines from a Mac
```

To develop online multiplayer locally, run `pnpm dev` here **and** run the relay
server from the [`realtime-infra`](https://github.com/klbsjpolp/realtime-infra) repo
(`pnpm dev:api`, serves http://127.0.0.1:8787). Point the web app at it by setting
`VITE_SKIPBO_API_URL=http://127.0.0.1:8787`.

Without the realtime-infra repo, use the in-repo **mock relay** instead
(`apps/web/tests/mock-relay/`, protocol-v2-faithful, in-memory):
`pnpm --filter @skipbo/web mock:relay` then
`VITE_SKIPBO_API_URL=http://127.0.0.1:8787 pnpm dev` and open two tabs.
The automated two-browser multiplayer E2E test
(`apps/web/tests/ui/online-multiplayer.spec.ts`) runs against the same mock.

See each app/package CLAUDE.md for scoped test commands.

## Debug Buttons

`DebugStrip` renders only when `import.meta.env.DEV` is true and is wired into both the local and online game screens. Among its actions:

- **Fill build pile** — fills build pile 0 to one card before completion
- **Drain deck** — leaves one card in the Pioche and moves the rest to the Retrait, so the next refill of two cards or more triggers a Remélange (a single-card refill just takes the last card)
- **Win** — immediately ends the game; the winner is whichever player's turn it currently is

In online mode, debug actions are allowed by the server only when `NODE_ENV !== 'production'`.

## Change Guidance

`AGENTS.md` has the full change matrix, mandatory validations, and durable invariants.  
Read it before making cross-cutting changes.

## Commit Messages

Commitlint enforces a 72-character max on the header (first line). Keep titles short; put detail in the body.

## Pull Requests

CodeRabbit does not review this repo automatically (fewer than 10 stars). After opening a PR,
wait for its `coderabbitai[bot]` comment and tick the **Trigger review** checkbox by editing that
comment (`- [ ]` → `- [x]` on the line with the `Trigger review` label). Leave the other checkboxes
(e.g. Autofix) unchecked.

## Key Environment Variables

```
VITE_SKIPBO_API_URL            # Backend WebSocket/HTTP API endpoint
VITE_SENTRY_DSN                # Browser Sentry DSN
BACKEND_SENTRY_DSN             # Lambda Sentry DSN
PWA_MINIMUM_SUPPORTED_VERSION  # Hard-update threshold for PWA clients
```

## Testing Layout

| Scope             | Location                                   | Runner                        |
| ----------------- | ------------------------------------------ | ----------------------------- |
| Game-core unit    | `packages/game-core/tests/`                | Vitest                        |
| Skipbo-runtime    | `packages/skipbo-runtime/tests/`           | Vitest                        |
| Web unit          | `apps/web/src/**/__tests__/`               | Vitest (jsdom)                |
| E2E               | `apps/web/tests/ui/*.spec.ts`              | Playwright                    |
| Visual regression | `apps/web/tests/ui/theme-contract.spec.ts` | Playwright (chromium-desktop) |

Coverage is attributed **per package** (each vitest config scopes `include` to its own `src/`).
A test in `apps/web` exercising `game-core` counts for neither — put tests in the package that owns the code.
