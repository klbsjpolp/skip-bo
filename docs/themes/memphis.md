# Memphis

## Document Contract

- Purpose: describe the `theme-memphis` look and record improvement ideas.
- Audience: contributors maintaining the Memphis theme.
- Source of truth: [../../apps/web/src/themes/memphis.css](../../apps/web/src/themes/memphis.css) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Soft & Playful
- **Label / icon:** "Memphis" / `Shapes`
- **Role:** 1980s Memphis-group design: pastel grounds, flat geometric confetti and thick black outlines with hard offset shadows. It replaced Bonbon (`theme-candy`), keeping its pink-and-mint base; stored `theme-candy` and `theme-bonbon` values migrate to `theme-memphis` (`src/lib/themeMigration.ts`).

## Palette & Typography

- Ink `#1d1a2b` for every outline, text and the slab side; paper `#fffaf2` zones and `#fffdf8` card faces.
- Accents: pink `#ff8fb8`, hot pink `#e8237a`, mint `#7fdcc0`, yellow `#ffd23f`, cobalt `#2f4fd6`.
- Card ranges: 1–4 green `#0b7d69`, 5–8 magenta `#d4155f`, 9–12 cobalt `#2f4fd6`, each with its own shape in the bottom-right corner (circle, triangle, squiggle).
- `Jost` (a geometric sans in the Futura mould) everywhere, falling back to Futura / Century Gothic. Pile labels are uppercase from the `lg` breakpoint only: on a phone they would grow the vertical labels and push the centre piles onto an extra row.

## Current Features

- Body: a pink-to-mint gradient under a confetti wallpaper ([`textures/memphis/pattern.svg`](../../apps/web/src/themes/textures/memphis/pattern.svg)) shown at 42 % opacity on a fixed `body::before`, so it never competes with the board.
- Zones are flat paper panels with a 3px ink outline (2px on phones, the layout's own width, so the centre row still fits) and an 8px hard offset shadow: pink for a seat, mint for the centre, cobalt on the active turn, yellow for the winner. A dot grid is printed in each zone's top-right corner.
- Cards: 2px ink outline, 3px hard ink shadow, 8px radius. The back is a Memphis composition ([`textures/memphis/card-back.svg`](../../apps/web/src/themes/textures/memphis/card-back.svg)).
- The Skip-Bo wildcard stacks a triangle, a sun and a half-disc over a cobalt squiggle ([`textures/memphis/skipbo.svg`](../../apps/web/src/themes/textures/memphis/skipbo.svg)), with the wordmark tilted in ink over a pink offset.
- Buttons get the same ink outline and hard shadow; the turn prompt sits on a yellow sticker.
- Selection is a hot-pink offset shadow, drop targets a cobalt one.
- Victory drifts geometric confetti over the winner area with a star-and-shapes emblem ([`textures/memphis/emblem.svg`](../../apps/web/src/themes/textures/memphis/emblem.svg)).
- A card turning over in flight shows an ink side (`--card-edge-color`).

## Improvement Ideas

- **Per-value shapes.** Twelve shapes instead of three would make each value recognisable at a glance, as retro's objects do.
- **Wobbling squiggles.** A slow, motion-safe wiggle on the wallpaper's squiggles would need them as their own layer.
