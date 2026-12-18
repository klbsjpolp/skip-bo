# Theming & CSS Guide

This document is the source of truth for how CSS is organized and how themes work in `apps/web`. Read it before adding a theme, adding a utility, or touching the global stylesheet.

## 1. Overview

- **Tailwind CSS 4.3** with the `@tailwindcss/vite` plugin. No `tailwind.config.*` file — every project token is declared in CSS via the `@theme` block in [`src/index.css`](../index.css).
- **Themes** are pure CSS — each one is a single `.theme-<name>` class that overrides design tokens and adds theme-specific decorations via native CSS nesting.
- **Theme switching** is owned by [`next-themes`](https://github.com/pacocoursey/next-themes). It puts a class on `<html>` (e.g. `class="theme-midnight"`); the CSS cascade does the rest. The selected theme is persisted to `localStorage` under the key `theme`.
- Legacy theme values are migrated at bundle load by [`src/lib/themeMigration.ts`](../lib/themeMigration.ts).

## 2. File map

```
src/
  index.css                  ← orchestration only (imports + @theme + @custom-variant)
  styles/
    base.css                 ← Tailwind v3→v4 border compat, :root tokens, typography, prefers-reduced-motion
    layout.css               ← player-area, center-area, hand-area, build/discard piles, etc.
    card.css                 ← .card utility, ranges, skipbo-text, placeholder, corner numbers, the flying card (animated-card) and its pieces
    drag.css                 ← drop-indicator, drop-target-hover, drag-source/ghost rules
    victory.css              ← winner border, victory layers, burst keyframes
    animations.css           ← card-flight, popper-animations, neon/glass keyframes
    utilities.css            ← project-wide utilities (container, vertical-text, text-muted-sm)
  themes/
    <name>.css               ← one per theme — see template below
    textures/                ← SVG textures used by themes (picado-*, vitrail-*, retro-*)
    README.md                ← (this file)
```

## 3. Tailwind 4 conventions (project rules)

These are conventions for **this project**. Tailwind 4 itself permits more than what we use here — these rules are about consistency, readability, and grep-ability, not Tailwind correctness.

### 3.1 `@theme` lives only in `index.css`

It binds project CSS variables (`--background`) to Tailwind names (`--color-background` → enables `bg-background`). **Themes never re-bind tokens here** — they override the underlying CSS variable on their `.theme-<name>` class.

### 3.2 `@utility` vs `@apply`

- **`@utility`** defines a named project utility. Use it when the same composition is needed in ≥2 places or when a name adds semantic meaning that the raw classes don't.
- **`@apply`** composes existing Tailwind utility classes inside a CSS rule. This is what the [official docs](https://tailwindcss.com/docs/functions-and-directives#apply-directive) describe it for.

**Project rule:** when the value being set is `var(--foo)`, write the native CSS rule instead of routing through `@apply text-(--foo)`. So:

```css
/* ✅ project style */
@utility card {
  @apply flex items-center justify-center font-bold cursor-pointer text-3xl rounded-card shadow-card;
  color: var(--card-color);
  background-color: var(--card-front-color);
  border: 1px solid var(--card-border-color);
}

/* ❌ avoid in this project — Tailwind allows it, but the variable usage gets
   hidden behind Tailwind's arbitrary-value syntax */
@utility card {
  @apply text-(--card-color) bg-(--card-front-color) rounded-(--card-radius)
    border border-(--card-border-color) shadow-(--card-shadow)
    flex items-center justify-center font-bold cursor-pointer text-3xl;
}
```

Reasoning:

- `color: var(--card-color)` is one line of normal CSS, immediately understood without Tailwind knowledge.
- It's grep-friendly: `rg "color: var\(--card-color"` finds it; `rg "text-\(--card-color"` is Tailwind-syntax-specific.
- It skips one layer of class-name transformation at build time.

**Promote frequently-used CSS variables into Tailwind named tokens.** When a `var(--foo)` value lives behind a `box-shadow:` / `border-radius:` / `color:` / etc. assignment in several places, register it in the `@theme` block under the matching Tailwind namespace so it becomes a real utility. This repo does it for shadows (`--shadow-card`, `--shadow-selected`, `--shadow-can-drop`), radii (`--radius-card`), and the full color palette (`--color-*`). After registration you write `@apply shadow-card` instead of `box-shadow: var(--card-shadow)`, the override stays themable (the @theme entry just forwards to the per-theme CSS variable), and components can also use `shadow-card` directly in className strings. Tailwind 4 namespaces worth knowing:

- `--color-*` → `bg-*`, `text-*`, `border-*`, `ring-*`, ...
- `--radius-*` → `rounded-*`
- `--shadow-*` / `--inset-shadow-*` / `--drop-shadow-*`
- `--font-*` / `--text-*` / `--tracking-*` / `--leading-*`
- `--animate-*` / `--ease-*`
- `--blur-*`, `--aspect-*`, `--perspective-*`

The bar for promotion: ~3+ usages of the same `box-shadow: var(--foo)` (or equivalent). One-off variables stay as `box-shadow: var(--foo)` — registering them in `@theme` just adds indirection.

**Don't ban `@apply`.** Composing Tailwind utilities into a named project class is exactly what it's for. The rule is only about CSS-variable assignments.

**Other direction: prefer Tailwind utilities for literal-value properties.** When a property's value has a Tailwind utility (`position: fixed` → `fixed`, `width: 1.5rem` → `w-6`, `pointer-events: none` → `pointer-events-none`, `opacity: 0.55` → `opacity-55`, `display: none` → `hidden`, etc.), prefer the `@apply` form over the native CSS rule. It reads as one declaration line, keeps the rule aligned with how the same properties are written in component className strings, and composes naturally with breakpoint / state / dark / motion-reduce variants:

```css
/* ✅ literal values via @apply, CSS-variable values native */
.victory-burst-piece {
  @apply absolute top-1/2 left-1/2 opacity-0 will-change-[transform,opacity];
  width: var(--victory-burst-size);
  height: calc(var(--victory-burst-size) * 1.6);
  background: var(--piece-color);
  animation: victoryPieceBurst 3000ms cubic-bezier(0.16, 1, 0.3, 1) infinite;
}

/* ❌ everything as native CSS when most properties had matching utilities */
.victory-burst-piece {
  position: absolute;
  top: 50%;
  left: 50%;
  width: var(--victory-burst-size);
  height: calc(var(--victory-burst-size) * 1.6);
  background: var(--piece-color);
  opacity: 0;
  animation: victoryPieceBurst 3000ms cubic-bezier(0.16, 1, 0.3, 1) infinite;
  will-change: transform, opacity;
}
```

The rule remains: **`var(--foo)` values stay native CSS**; literal values prefer Tailwind utilities. Edge cases that have no Tailwind equivalent (`writing-mode: sideways-rl`, complex multi-layer `background-image`, `mask-image`, `transform` strings with custom-property interpolation, etc.) stay as native CSS too.

### 3.3 Native CSS nesting everywhere

Use `&` for descendants inside `@utility` blocks and inside theme blocks. Mirror Tailwind's modifier philosophy: `&.selected`, `&::before`, `&:hover`.

```css
@utility drop-indicator {
  @apply relative rounded-card;

  &.can-drop:hover {
    @apply shadow-can-drop;

    &::before {
      @apply content-[''] absolute z-10 border-dashed border-2;
      border-color: var(--drop-indicator-color);
    }
  }
}
```

### 3.4 Single-block themes

Every selector for a theme lives inside one `.theme-<name>` block. The only exception is `@keyframes` — CSS spec forbids nesting them inside a selector, so they stay top-level at the bottom of the file.

```css
.theme-azulejos {
  --background: ...;
  /* ...tokens... */

  & body {
    background-image: ...;
  }
  & .card {
    /* tweaks */
  }
  & .card.skipbo-text {
    /* Skip-Bo */
  }

  & body::before {
    @variant max-sm {
      display: none;
    }
  }
}

@keyframes azulejos-foo {
  /* ... */
}
```

### 3.5 `@custom-variant` and `@variant`

- `@custom-variant` defines a new project-wide variant. The project has one: `dark (&:is(.dark *))` in `index.css`. Add new ones only when project-wide; avoid one-off variants per component.
- `@variant <name> { ... }` applies an existing variant in CSS — use it instead of writing the matching `@media` query by hand. For accessibility/responsive overrides this is the idiomatic Tailwind 4 form:

  ```css
  /* ❌ avoid */
  @media (prefers-reduced-motion: reduce) {
    .victory-burst-layer {
      display: none;
    }
  }

  /* ✅ prefer */
  .victory-burst-layer {
    @variant motion-reduce {
      display: none;
    }
  }
  ```

  Same idea for `motion-safe`, `dark`, `sm` / `md` / `lg` / `xl` / `2xl` and their `max-*` counterparts — anything Tailwind already names as a variant. Prefer `@variant lg` over `@media (width >= 64rem)` and `@variant max-sm` over `@media (max-width: 640px)`. The one exception in this repo is the `container` utility, which gates a custom `max-width: 1400px` that falls between Tailwind's `xl` (1280px) and `2xl` (1536px) — that one stays a raw `@media (min-width: 1400px)` query because no built-in variant matches.

- When the value being set has a Tailwind utility (e.g. `display: none`, `width: 1.5rem`, `position: fixed`), prefer the inline `breakpoint:utility` form inside an `@apply` chain over a `@variant <bp> { ... }` block. The override sits on the same line as the base utilities and reads as one rule:

  ```css
  /* ✅ prefer when the value has a Tailwind utility */
  @utility vertical-text {
    @apply transform rotate-180 flex items-center w-5 lg:w-6;
    writing-mode: sideways-rl;
    &:has(br) {
      @apply w-10 lg:w-12;
    }
  }

  /* ✅ still required when the value is a CSS variable */
  :root {
    @variant lg {
      --card-width: 70px;
      --card-height: 100px;
    }
  }
  ```

  Tailwind has no utility for setting a custom property, so CSS-variable responsive overrides must use `@variant <bp> { --foo: ... }`.

### 3.6 `@layer`

Used only where it materially matters for cascade winning — currently `@layer utilities` in [`styles/drag.css`](../styles/drag.css) so the `is-drag-source` visibility override reliably beats the `.card` and `lg:visible` cascades. Default: no `@layer` wrapper; rely on file import order in `index.css`.

### 3.7 Arbitrary values discouraged

`text-[12px]`, `border-[2px_dashed_var(...)]` and friends sneak typed values into the markup. Either add a design token (`--text-2xs` already exists for the small case) or write native CSS in a `@utility`.

## 4. Theming rules (specific to Skip-Bo)

These come from incidents that shipped to production. Don't relax them without understanding the why.

1. **Use `background-image:` — never the `background:` shorthand on body or anything that needs a stable `background-color`.** The shorthand resets `background-color` to transparent. iOS Safari samples the body's `background-color` when tinting the status bar; a transparent body falls back to white in light mode. This is what made Neon's status bar look wrong even though the meta `theme-color` was correct.

2. **Keep `--background` close to what's actually painted at the top of the page.** [`useThemeColorMeta`](../hooks/useThemeColorMeta.ts) writes `--background` into `<meta name="theme-color">`, and `bg-background` paints the body with it. A wildly off-base value makes the iOS bar mismatch the page.

3. **Multi-layer gradients must be comma-separated.** Browsers silently drop a `background-image` declaration whose layers are space-separated. `candy.css` and `retro-space.css` shipped broken halos for this reason.

4. **When overriding a multi-layer `background-image`, the matching `background-size` and `background-repeat` lists must have the same number of entries as the layers.** CSS cycles shorter lists, so a layer can silently inherit a tile size meant for another layer (Rainbow's lightning shipped with the sun glow tiling four times because of this).

## 5. Theme file template

```css
.theme-<name> {
  /* === Core color scheme === */
  --background: ...;
  --foreground: ...;
  --primary: ...;        --primary-foreground: ...;
  --secondary: ...;      --secondary-foreground: ...;
  --success: ...;        --success-foreground: ...;
  --destructive: ...;    --destructive-foreground: ...;
  --muted: ...;          --muted-foreground: ...;
  --accent: ...;         --accent-foreground: ...;
  --popover: ...;        --popover-foreground: ...;
  --border: ...;
  --ring: ...;
  --text-color: ...;
  --title-color: ...;

  /* === Card surface === */
  --card-front-color: ...;
  --card-back-color: ...;
  --card-border-color: ...;
  --card-color: ...;
  --card-radius: ...;
  --card-shadow: ...;
  --card-edge-color: ...;   /* side of a card turning over in flight — see §5.2 */
  /* --card-thickness: only if the default slab (2px, 3px from lg) is wrong for the material */

  /* === Card number colors (1–4, 5–8, 9–12) === */
  --card-g1: ...;
  --card-g2: ...;
  --card-g3: ...;

  /* === Skip-Bo special card === */
  --skipbo-text: ...;
  --skipbo-bg: ...;

  /* === Selection & drag === */
  --selected-border-color: ...;
  --selected-shadow: ...;
  --drop-indicator-color: ...;
  --can-drop-shadow: ...;
  --active-turn-color: ...;

  /* === Victory layer (only what differs from :root defaults) === */
  --victory-border: ...;
  --victory-accent: ...;
  --victory-piece-1: ...;  /* ...etc */

  /* === Theme-internal tokens (private to this theme) === */
  /* Prefixed for clarity: --vitrail-* (glass),
     --retro-space-* (retro-space), etc. */

  /* === Body / page chrome === */
  & body {
    background-image: ...;
  }

  /* === Card customizations === */
  & .card { /* tweaks */ }
  & .card.skipbo-text { /* Skip-Bo */ }
  & .card.normal-card[data-value='N'] { /* per-value, e.g. metro.css */ }

  /* === Player / center area overrides === */
  & .player-area, & .center-area { ... }

  /* === Responsive overrides (use @variant <breakpoint>, not raw @media) === */
  & .player-area .discard-piles {
    @variant max-sm { ... }
  }
}

/* === Theme-local keyframes (top-level by CSS spec) === */
@keyframes <name>-foo { /* ... */ }
```

**Sections appear in this order.** Empty sections are removed (don't keep empty headers).

### 5.1 Card-decoration mechanisms

The card DOM ([`Card.tsx`](../components/Card.tsx)) gives a few hooks worth knowing when driving per-card art:

- **`currentColor` inside a `.card.normal-card` = the value-group colour.** The `card-range-*` utility sets `color: var(--card-g{1,2,3})` on `.card`, so children/pseudos inherit it — e.g. `.card-inner { background-color: currentColor }` paints a band in the group colour without per-value rules.
- **`content: attr(data-value)` only works on `.card`'s own `::before`/`::after`** (`data-value` lives on `.card`). Pseudos of descendants (`.card-corner-inset`, `.card-number`) can't read it — fall back to per-value `&[data-value='N'] … { content: 'N' }` for extra corners.
- **One-shot burst on `.selected`/state classes:** use `animation: … forwards` **and** set the resting state (`opacity: 0`, the centring `transform`) in the base rule. Without `forwards` the element snaps back to the un-animated base after the keyframes (visible + off-centre).
- **Transition a state indicator instead of popping it:** render the pseudo always (e.g. `opacity: 0`) and only flip opacity on the state class, so it eases with `.player-area`'s existing `0.6s` turn transition.

### 5.2 The flying card and its slab

A card in flight is rendered by [`AnimatedCard.tsx`](../components/AnimatedCard.tsx), not by the board. When it changes side on the way (an opponent's card leaving its hand, the local player's draw, and every Retrait card a Remélange pours back into the Pioche, which turns face down) it turns over as a **slab**: the visible face, a few card-shaped layers in the edge colour stacked behind it, and a flight shadow that narrows with it. Each layer is stretched over everything between its depth and the face, so the one at the back is the whole silhouette in a single box and the slab is solid at any angle and any thickness. The flip slows down while the card is edge-on — to about half its mean speed, never to a stop — so that the thickness is seen. The flip lasts 40 % of the flight and at least 240ms, but never longer than the flight. At 60 Hz the face is narrower than 30 % of the card for three or four frames of a short flight and five of the longest, and narrower than 15 % for two or three frames of a short flight — three on the commonest, a flight of exactly 300ms, whose frames either side of edge-on show 13 % of the card — and three of the longest. The edge is wider than the face for at most one of those frames on the default slab of a short flight, two on a thicker slab or a long flight. The geometry and the tempo live in [`utils/cardFlip.ts`](../utils/cardFlip.ts); the boxes are sized by the `animated-card` utility in [`styles/card.css`](../styles/card.css).

What a theme sets:

- **`--card-edge-color`** — every theme declares it. Build it from tokens the theme already owns, and pick it for contrast with the _board_: for two to four frames at 60 Hz the face is narrower than 15 % of the card, its edge beside it and nothing but the board around them, and the flip is at its slowest then. `--card-border-color` is often wrong here (transparent in Metro, the page colour in Picado, white on white in Rummy). It must not depend on the card's value: the face changes at the very moment the edge is all there is to see.
- **`--card-thickness`** — only when the material calls for it (a stone block, a sheet of paper). It is read from JavaScript, so it has to be a plain `px` length: no `calc()`, no `em`. Use `@variant lg` for the desktop value, like `:root` does. One layer is used per pixel of thickness, six at most; a thicker slab is still solid, it just has no more than six strata.

Both tokens are pinned by `tests/ui/theme-contract.spec.ts`, restated per theme in `tests/ui/helpers.ts`: the thickness on both sides of `lg` (`expectedCardThickness`), and the colour the edge paints, as a canvas draws it, which must also be opaque (`expectedCardEdgeColor`). A theme that changes either changes it there too, and a new theme adds its edge colour there.

What a theme may restyle, and the two cases that already do:

| Piece                        | What it is                                                          | Restyled by                                                                                                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.animated-card-shadow`      | the flight shadow, on its own box so it can narrow with the slab    | Metro removes it (flat theme).                                                                                                                                                                                                      |
| `.animated-card-edge`        | one layer of the slab's side; opaque, card-shaped, behind the faces | No theme does. A theme that cuts its cards (a `clip-path` on `.card`, as origami's fold) has the side cut the same way by the flip itself: see below.                                                                               |
| `.animated-card-edge-window` | the box the edge layers are drawn through; does nothing by default  | Glass gives it `clip-path: inset(0)`. A `clip-path` here is an opt-in: the flip then slides the window along the visible face so the layers are painted beside it, never under it. Needed by any theme whose faces are see-through. |

Rules that come from how the slab is built — each one was a bug during development:

- **Keep the edge layers opaque.** They sit behind the faces. Behind an opaque face that is invisible; a translucent or hollow layer just weakens the frames in which the edge is all there is — the very frames the flip slows down for.
- **Do not set `transform`, `scale`, `translate` or `rotate` on these pieces** — including through Tailwind's `scale-*` / `translate-*` / `rotate-*` utilities, which write the individual properties. The flip animates `transform`; the individual properties multiply with it instead of being replaced by it.
- **Do not size a piece by its content or by its parent.** A draw is portaled into the fanned hand, where `.card` is `position: absolute`: an auto-sized wrapper around it is zero pixels tall there and fine everywhere else.
- **Add nothing inside `.card` for the flight** — themes style its direct children and both of its pseudo-elements. And do not give a piece the class `card` or `back`: it would inherit the whole card treatment (and a backdrop blur in Glass).
- Both faces of a flipping card are in the DOM for the whole flight. A rule scoped `.animated-card .card…` matches the hidden one too.
- **Cut the back as the front mirrored**, as a real card is, if the theme cuts its cards with a `clip-path` on `.card`. The flip gives the edge layers the outline of the face the card leaves with and draws them mirrored from mid-flip, so the side is cut where the visible face is, whichever way the card turns over — face up for a draw, face down for a Retrait card. Do not give the layers a fixed `clip-path` of their own: one shape is right for one direction of turn only, and origami's old cut at both corners left the side missing beside a Retrait card's square corner. The geometry spec checks that the back is the front mirrored.

Checked by [`tests/ui/card-flip-geometry.spec.ts`](../../tests/ui/card-flip-geometry.spec.ts), the only spec that looks at a card in flight — every other one goes through helpers that hide it.

## 6. Token catalog

Tokens read by global code in `styles/*.css` are **universal**. Themes override them but don't invent new names for the same concept. Theme-only tokens get a prefix (`--vitrail-*`, `--retro-space-*`, etc.).

### Universal tokens

| Token                                                   | Type        | Default in `:root`                                    | Read by                                                        |
| ------------------------------------------------------- | ----------- | ----------------------------------------------------- | -------------------------------------------------------------- |
| `--background`                                          | color       | `hsl(0 0% 100%)`                                      | `body`, `useThemeColorMeta` (writes into `<meta theme-color>`) |
| `--foreground`                                          | color       | `hsl(0 0% 3.9%)`                                      | base text                                                      |
| `--primary` / `--primary-foreground`                    | color       | `(undefined / undefined)`                             | Tailwind `bg-primary`, `text-primary-foreground`               |
| `--secondary` / `--secondary-foreground`                | color       | `(undefined)`                                         | `.player-area`, `.center-area`, Tailwind                       |
| `--success` / `--success-foreground`                    | color       | `hsl(142 72% 42%) / hsl(0 0% 98%)`                    | Tailwind                                                       |
| `--destructive` / `--destructive-foreground`            | color       | `hsl(0 84.2% 60.2%)`                                  | Tailwind                                                       |
| `--muted` / `--muted-foreground`                        | color       | `hsl(0 0% 96.1%) / hsl(0 0% 45.1%)`                   | Tailwind                                                       |
| `--accent` / `--accent-foreground`                      | color       | `hsl(0 0% 96.1%) / hsl(0 0% 9%)`                      | Tailwind                                                       |
| `--popover` / `--popover-foreground`                    | color       | `hsl(0 0% 100%) / hsl(0 0% 3.9%)`                     | Select dropdown                                                |
| `--border`                                              | color       | `hsl(0 0% 89.8%)`                                     | Tailwind `border-border`                                       |
| `--ring`                                                | color       | `hsl(0 0% 3.9%)`                                      | Tailwind focus ring                                            |
| `--input` / `--input-foreground`                        | color       | `var(--primary)`                                      | Form inputs                                                    |
| `--text-color`                                          | color       | _(theme-set)_                                         | `body`                                                         |
| `--title-color`                                         | color       | _(theme-set)_                                         | `h1`, `h2`                                                     |
| `--radius`                                              | length      | `0.5rem`                                              | Tailwind `rounded-*`                                           |
| `--card-width`                                          | length      | `46px` / `70px` ≥64rem                                | `.card`, card stacks                                           |
| `--card-height`                                         | length      | `66px` / `100px` ≥64rem                               | `.card`, `card-height` utility                                 |
| `--stack-diff`                                          | length      | `16px` / `20px` ≥64rem                                | discard pile stacking                                          |
| `--card-thickness`                                      | length (px) | `2px` / `3px` ≥64rem                                  | `AnimatedCard` (from JS): thickness of a card turning over     |
| `--card-edge-color`                                     | color       | `--card-front-color` mixed 20% with `--foreground`    | `.animated-card-edge`: the side of that card (§5.2)            |
| `--card-front-color`                                    | color       | `white`                                               | `.card` background                                             |
| `--card-back-color`                                     | color       | _(theme-set)_                                         | `.card-back` utility                                           |
| `--card-back-bg`                                        | bg-image    | _(optional override of `--card-back-color`)_          | `.card-back` utility                                           |
| `--card-border-color`                                   | color       | _(theme-set)_                                         | `.card`, `.placeholder`                                        |
| `--card-color`                                          | color       | _(theme-set)_                                         | `.card` text                                                   |
| `--card-radius`                                         | length      | _(theme-set)_                                         | `.card`, `.placeholder`, `.drop-indicator`                     |
| `--card-shadow`                                         | shadow      | _(theme-set)_                                         | `.card`, `.discard-pile-stack`                                 |
| `--skipbo-text` / `--skipbo-bg`                         | color       | `(undefined) / white`                                 | `.skipbo-text` utility                                         |
| `--card-g1` / `--card-g2` / `--card-g3`                 | color       | `#0f0 / #f00 / #f0f` (deliberately ugly to fail loud) | card values 1–4 / 5–8 / 9–12                                   |
| `--selected-border-color`                               | color       | `#f59e0b`                                             | `.card.selected`, `.drop-target-hover`                         |
| `--selected-shadow`                                     | shadow      | `0 0 20px var(--selected-border-color)`               | `.card.selected`                                               |
| `--drop-indicator-color`                                | color       | `var(--selected-border-color)`                        | `.drop-indicator`                                              |
| `--can-drop-shadow`                                     | shadow      | `0 0 15px var(--selected-border-color)`               | `.drop-indicator.can-drop`                                     |
| `--active-turn-color`                                   | color       | `var(--primary)`                                      | `.player-area.active-turn` ring                                |
| `--victory-border`                                      | color       | `#d8b657`                                             | `.player-area.winner`                                          |
| `--victory-accent` / `--victory-accent-soft`            | color       | _(derived)_                                           | `.victory-accent`                                              |
| `--victory-accent-opacity`                              | number      | `0`                                                   | `.victory-accent` opacity                                      |
| `--victory-pattern-image`                               | bg-image    | `none`                                                | `.victory-pattern`                                             |
| `--victory-pattern-opacity`                             | number      | `0`                                                   | `.victory-pattern`                                             |
| `--victory-pattern-size` / `--victory-pattern-drift-to` | length-pair | `48px 48px / 24px 24px`                               | `.victory-pattern`                                             |
| `--victory-pattern-animation`                           | animation   | `victoryPatternDrift 2s linear infinite`              | `.victory-pattern`                                             |
| `--victory-piece-1..4`                                  | color       | `#f59e0b / #ef4444 / #22c55e / #3b82f6`               | `.victory-burst-piece`                                         |
| `--victory-burst-size`                                  | length      | `11px`                                                | `.victory-burst-piece`                                         |
| `--victory-burst-distance-scale`                        | number      | `0.88` (desktop), `0.72` (mobile)                     | burst geometry                                                 |
| `--victory-shine-opacity` / `--victory-flyby-opacity`   | number      | `0`                                                   | optional victory layers                                        |

### Keyboard-layer classes

Two utilities in `styles/utilities.css` that themes may restyle but never have to:

| Class             | Where                                | Notes                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.key-hint-badge` | under each of the local seat's piles | Borrows the version badge's recipe (`text-xs`, `text-muted-foreground/80`, tabular figures) rather than its `.app-version-badge` class — minecraft and glass restyle that one into a footer chip, which is wrong repeated across the board. Absolute and `opacity-0` at rest; `body[data-key-hints='visible']` fades it in. Must never take layout, or every visual baseline moves. |
| `.shortcut-key`   | keycaps in the `?` cheat sheet       | `bg-secondary` / `text-secondary-foreground`, so it follows the theme without per-theme work.                                                                                                                                                                                                                                                                                       |

### Theme-internal tokens (private to one theme)

Each theme can declare additional tokens that are only read inside its own block. Keep a meaningful prefix.

| Prefix            | Owner             | Purpose                                                                 |
| ----------------- | ----------------- | ----------------------------------------------------------------------- |
| `--vitrail-*`     | `glass.css`       | stone, lead, gold, glass colour and textures of the stained-glass theme |
| `--retro-space-*` | `retro-space.css` | corner-number positioning, font sizing                                  |
| `--minecraft-*`   | `minecraft.css`   | border texture tuning, text drop shadow, button outline and bevel       |
| `--rainbow-*`     | `rainbow.css`     | per-card-value rainbow stops                                            |
| `--steampunk-*`   | `steampunk.css`   | brass/copper accent stops                                               |
| `--neon-*`        | `neon.css`        | gas colours, rivets, tube and pictogram                                 |
| `--retro-*`       | `retro.css`       | grout, print outline, aluminium trim, font and per-value tile art       |
| `--noel-*`        | `noel.css`        | night, pine, holly red and gold, candy-cane frame, tinsel, display font |

## 7. Adding a new theme — checklist

1. Copy a similar theme as a starting template (e.g. `cp azulejos.css <name>.css`).
2. Set all required tokens in section order — including `--card-edge-color` (§5.2), which every theme declares and the theme contract pins: add the colour it paints to `expectedCardEdgeColor` in `tests/ui/helpers.ts`, then play a local game and watch an opponent card turn over. **Minimum** required by `theme-contract.spec.ts`:
   - `--background`
   - `--foreground`
   - `--selected-border-color`
   - `--card-g1` (and conventionally `--card-g2`, `--card-g3` too)
3. Add the theme to [`packages/game-core/src/types/index.ts`](../../../../packages/game-core/src/types/index.ts) `themes` array: `{ value: 'theme-<name>' as const, label: '<Display Name>', icon: '<LucideIconName>', status: null }`. The array also controls **dropdown order** and the `NEW`/`UPDATED` badge (`status`); keep its `ThemeStatus` type (removing the last `UPDATED`/`NEW` use narrows the union and breaks `ThemeSwitcher`'s `=== 'UPDATED'` comparison). The default theme is `defaultTheme` in [`Root.tsx`](../Root.tsx). The picker's top level shows only the themes in `FEATURED_THEMES` ([`lib/themeMenu.ts`](../lib/themeMenu.ts)) plus any theme badged `NEW`; every other theme goes under **Autres**, which expands in place. So a new theme leaves the top level when its `NEW` badge is removed, unless it is added to `FEATURED_THEMES`. The random button still picks from every theme.
4. Add an `@import './themes/<name>.css';` line to [`index.css`](../index.css), alphabetical.
5. Run `pnpm --filter @skipbo/web exec playwright test tests/ui/theme-contract.spec.ts --project=chromium-desktop`. The first run generates the baseline PNG snapshot — commit it.
6. If the theme is one of the [`representativeThemes`](../../tests/ui/helpers.ts) used by `layout-and-accessibility.spec.ts`, also commit those snapshots.
7. **Adding/reordering/re-badging a theme, or changing `FEATURED_THEMES`, changes the `theme-switcher-open` snapshot** in `layout-and-accessibility.spec.ts` (it shows the picker's top level) — regenerate it too, not just the theme-contract baselines.
8. Run `pnpm --filter @skipbo/web exec playwright test tests/ui/readability.spec.ts --project=chromium-desktop` to confirm the new theme meets the [readability contract](#11-readability-contract).

> Baselines are Linux-only (`*-linux.png`): on a Mac, generate them with `pnpm test:visual:update:docker` — see §8.

## 8. Visual regression workflow

- Snapshot location: `apps/web/tests/ui/<spec>-snapshots/`. The PNGs are stored in **Git LFS** (`.gitattributes`); install `git-lfs` before cloning or pushing — `.husky/pre-push` uploads the objects, and refuses to push without it.
- **Baselines are Linux-only** (`*-linux.png`), rendered in the official Playwright Docker image whose tag the lockfile pins. CI's `ui` job runs in that image. On any other OS, `playwright.config.ts` sets `ignoreSnapshots`: every test still runs, but screenshots are neither compared nor written (a `-darwin.png` is gitignored). Fonts are self-hosted ([`styles/fonts.css`](../styles/fonts.css)) so a rendering never depends on reaching Google Fonts.
- Where to run them:

  | Machine                    | Check                     | Update                                                       |
  | -------------------------- | ------------------------- | ------------------------------------------------------------ |
  | Mac with Docker / OrbStack | `pnpm test:visual:docker` | `pnpm test:visual:update:docker`                             |
  | Linux (cloud session, CI)  | `pnpm test:visual`        | `pnpm test:visual:update`                                    |
  | Anywhere, no Docker        | the CI `ui` job           | `gh workflow run update-visual-baselines.yml --ref <branch>` |

  The workflow regenerates every baseline in the image, commits them to the branch and re-runs CI. A Linux cloud session runs Chromium natively, not in the image; `maxDiffPixelRatio` absorbs that small difference, but when a cloud run and CI disagree, CI's image is the reference — regenerate with the workflow.

- Update one spec: append its path to any update command above, e.g. `pnpm test:visual:update:docker tests/ui/theme-contract.spec.ts` (both projects run; `--update-snapshots=all` is already in it).
- Always open the Playwright HTML report (`apps/web/playwright-report/index.html`) and inspect the diff PNG before accepting an updated baseline.

## 9. Adding a new utility — decision flow

- Used in ≥2 places **and** the name carries semantic meaning beyond the raw classes? → `@utility`. Place it in `styles/utilities.css` for project-wide, or in the matching domain file (`card.css`, `drag.css`, `victory.css`, `animations.css`).
- Used in one place? → leave inline. Don't extract.
- Sets a CSS variable value? → native CSS, not `@apply`.
- Composes a few Tailwind classes under a project-specific name? → `@apply` is fine.

## 10. Anti-patterns

These all have shown up in past incidents or get debated in review. Skip them.

- `@apply` setting `var(--foo)` (project convention, §3.2).
- One-off `@custom-variant` per component.
- Hardcoded color values in component JSX (`style={{ color: '#ff0' }}`) — always go through a CSS variable, even if it's defined only in `:root`.
- Duplicating an existing universal token under a new name in a theme file.
- `background:` shorthand on body or anywhere that needs a stable `background-color` (see §4.1).
- Splitting a theme into multiple sibling `.theme-<name> selector { ... }` rules instead of one nested block (see §3.4).
- Space-separated multi-layer gradients (see §4.3).
- Structural selectors (`:only-child`, `:last-child`, `:nth-last-child(… of …)`) that identify a pile's cards by "not the empty placeholder". Say `.card` explicitly. Pile containers hold non-card children too — the keyboard hint badge is one — and a looser set silently hands "topmost card" to one of them. This broke Metro's discard collapse when the badges landed.

## 11. Readability contract

Themes have a lot of artistic freedom, but three elements must remain readable
regardless of theme art. These are enforced by
[`tests/ui/readability.spec.ts`](../../tests/ui/readability.spec.ts).

### 11.1 Filled card values must meet contrast

`.card.normal-card .card-number` is the canonical place card values are read.
Its computed `color` (from `--card-g1` / `--card-g2` / `--card-g3`) must reach
**≥ 3:1 contrast** against the effective card background (WCAG AA for large
text — card values render at `text-3xl`/bold).

**`.card.empty-card` is exempt.** The `Vide` placeholder is a hint, not
information; it _should_ recede so it does not compete with real card values.
Selectors in the spec explicitly skip `.empty-card`. The slot outline itself
(`.placeholder` dashed border) still needs to be perceivable — if your theme
suppresses it, restore it some other way.

### 11.2 The turn-state prompt must meet contrast

`[data-testid="game-message"]` (e.g. "Sélectionnez une carte", "L'IA joue")
must reach **≥ 3:1 contrast** against the effective board background. This is
the only visible cue for whose turn it is on themes that don't strongly tint
the active-player band.

What is measured is the label inside the heading (`[data-testid="game-message"] > span`):
its `color`, against the first opaque `background-color` found walking up from
the label itself — the label, then the `h1`, then the page. A theme can
therefore put the prompt on a surface of its own (Nordic sews it on a cream
label) on the span or on the `h1`, and it is measured there. A
`background-image` alone (Vitrail's plaque gradient) is not read: give such a
surface a `background-color` too, or make sure the text also reads on what
lies behind it.

### 11.3 The selected card must be visibly different from unselected

`.card.selected` must differ from a sibling `.card.normal-card:not(.selected)`
in at least one of: `border-color`, `box-shadow`, or `transform`. The default
`--selected-shadow` + `--selected-border-color` + `translateY(-5px)` from
[`styles/card.css`](../styles/card.css) already provides this; a theme that
overrides `&.card.selected { ... }` must preserve a perceivable delta.

If a theme genuinely cannot meet 11.1 or 11.2 due to its visual identity, the
fix is to adjust the token (`--card-g*`, `--card-front-color`,
`--text-color`), not to relax the threshold. The threshold lives in one
place: `MIN_LARGE_TEXT_CONTRAST` in `readability.spec.ts`.

### 11.4 UI chrome contrast

Buttons and dialog body text must also be readable in every theme. The spec
opens the New Game dialog and asserts ≥ **4.5:1** contrast (WCAG AA normal
text) on:

- The toolbar triggers: `[data-testid="new-game-trigger"]`,
  `[data-testid="theme-switcher-trigger"]`,
  `[data-testid="theme-randomizer-button"]`.
- Every `<button>` inside `[data-testid="new-game-dialog"]`.
- Body copy (headings, paragraphs, labels) inside the dialog.

The threshold is higher here than for cards (4.5 vs 3) because button labels
and dialog copy render at `text-sm` / `text-base` — they do not qualify as
"large text" under WCAG.

If a theme tints `--primary`, `--secondary`, `--card`, or `--popover`, verify
both the surface color **and** the matching `*-foreground` token together —
they form the contrast pair the spec measures.

Three patterns surfaced repeatedly while bringing every theme up to ≥4.5:1.
Watch for them when authoring a new theme or rebalancing an existing one:

1. **`--primary-foreground` is the most-failed pair.** Most themes default to
   white/cream foreground on a saturated mid-tone primary, which lands around
   2.5–4.0:1. The fix is almost always to either deepen `--primary` (when the
   theme's brand color tolerates it) or flip `--primary-foreground` to a dark
   value matching the theme's text. Rainbow, memphis, glass, retro-space, and
   origami all use the "flip to dark fg" approach; metro, neon, retro,
   minecraft use the "deepen primary" approach.

2. **`--input` needs its own value when the trigger sits over a coloured
   body.** [`ui/select.tsx`](../components/ui/select.tsx) styles the
   `SelectTrigger` with `bg-input/75 text-input-foreground` — the 75% alpha
   means the trigger surface is composited with whatever is behind it. The
   default `--input: var(--primary)` works when the body is light, but fails
   when the body is dark (the composite is muddier than the primary alone)
   or when the body is bright (the composite is washed out). Themes with
   coloured bodies — retro, retro-space, steampunk, glass — override
   `--input` independently of `--primary` so the trigger reads on its own.

3. **`--muted-foreground` defaults to a light gray that fails on themed
   surfaces.** The shadcn default `hsl(0 0% 45.1%)` (≈ `#737373`) is tuned
   for a near-white body and falls below 4.5:1 against most coloured
   dialogs, popovers, or close-button backgrounds. Themes with non-white
   bodies should set their own `--muted-foreground` — typically a deeper
   gray for light themes (e.g. retro `#3a4552`) and a lighter gray for dark
   themes (e.g. neon `hsl(0 0% 65%)`).

### 11.5 Skip-Bo wildcard accessible name

The Skip-Bo card's visual treatment varies wildly across themes (wordmark
clipped on Metro's tile pattern, swords on Minecraft, fold on Origami).
[`Card.tsx`](../components/Card.tsx) pins the accessible name to
`"Skip-Bo wild card"` whenever a Skip-Bo card is rendered face-up, so screen
readers and the readability spec can identify the wildcard regardless of the
theme's art. **Do not hide that text via `display: none` / `text-indent: -9999px`
in a theme override** — replace the visual treatment, but keep the DOM text.

## 12. Tooling

- **`.editorconfig`** at the repo root locks `indent_size = 2` for everyone.
- **Prettier** (`.prettierrc.json`) formats `.ts`, `.tsx`, `.js`, `.json`, `.md`, `.css`, `.yml`. Run `pnpm format` (write) or `pnpm format:check` (CI).
- **`pnpm lint`** runs `format:check` before the ESLint chain, so a failed format will fail lint.
