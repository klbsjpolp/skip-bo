# Vitrail (glass)

## Document Contract

- Purpose: describe the `theme-glass` look (labelled « Vitrail ») and record improvement ideas.
- Audience: contributors maintaining the stained-glass theme.
- Source of truth: [../../apps/web/src/themes/glass.css](../../apps/web/src/themes/glass.css) and its textures `apps/web/src/themes/textures/vitrail-*.svg` for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Tactile & Crafted
- **Label / icon:** "Vitrail" / `Church`
- **Role:** Gothic cathedral stained glass (12th–13th-century rose windows and lancets: generic geometry only, no figurative panel). The board stands in the nave of a modernist basilica of old sandstone, every card a window of the same glazier.
- **Why the class is still `theme-glass`:** it was the liquid-glass « Verre » theme until its redesign. Keeping the value keeps a player's saved choice and the Sentry `theme.active` history valid with no migration.

## Palette & Typography

- Nave: sandstone in half-light `#3d3129` → `#120e0c` (body colour `#2a2724`; niches `#3b362f` / `#4a443b`), lead `#1b1a1c`, weathered lead `#9a958a` (the side of a flipping card), silver-stain gold `#d9a441` / `#f2c94c`, cream glass `#fff4dc`.
- Twelve glass colours, one per value, each deep enough for the cream digit to clear 3:1 (4.1 to 8.8:1): 1 ruby `#9e1b32`, 2 cobalt `#1f4aa8`, 3 amber `#a86a0a`, 4 emerald `#1b7a4a`, 5 violet `#6b2f8f`, 6 flame orange `#b4471a`, 7 turquoise `#0f6f86`, 8 rose purple `#a3266a`, 9 moss `#5c7a1e`, 10 indigo `#3a3a9e`, 11 garnet `#7d1f4f`, 12 deep azure `#24578f`. Consecutive values never share a hue family. `--card-g1..g3` are all cream, for the contract.
- `Uncial Antiqua` for headings and the Skip-Bo scroll, `Cinzel` 700 for card digits, the default font for body text.

## Current Features

- Body is the nave of a basilica of old sandstone in half-light (`vitrail-nave.svg`, drawn by [`generate-vitrail-nave.mjs`](../../apps/web/scripts/generate-vitrail-nave.mjs); generic modernist architecture, no real building): columns that rise like trunks and branch under the vault at stone knots, parabolic arches receding to a great leaded window with a small rose above it, a vault pierced with gold openings, and shafts and pools of coloured light — greens and blues on the left, reds and ambers on the right. It sits on a fixed layer behind the board, cropped to the screen around its middle, over a solid stone body colour (the iOS status-bar tint). The status line is carved on a stone plaque so it reads over light and shadow alike. Player and centre zones are carved stone niches; the centre carries a faint tracery.
- Number faces: the glass colour is the solid background (what the readability spec measures). Over it, a panel SVG per range: a gold border with pearls and ruby corner blocks, then pieces fanning out from a clear medallion, each piece shaded on its own and leaded. The medallion's shape tells the range without colour: roundel for 1–4, lozenge for 5–8, quatrefoil for 9–12. A tiled blown-glass texture (`vitrail-glass.svg`) and a light from the top corner sit over it, and each face spills a little of its colour on the stone.
- Digits are cream glass leaded in Cinzel; the corner value sits on a small lead plaque on the gold border.
- Card backs are a twelve-petal rose window (one petal per value colour) over cobalt quarries, in the same gold border (`vitrail-back.svg`).
- The Skip-Bo wildcard is a pointed lancet glazed with every value's glass (`vitrail-lancet.svg`), its name on a cream scroll in Uncial. The DOM text stays: it is the accessible name.
- The active zone gets a gold ring and a shaft of coloured daylight across its niche (opacity transition, nothing looping). The selected card is lit gold; a drop target glows with warm white light.
- Victory: the rose window as emblem (`vitrail-rose.svg`), a lattice of leaded lozenges drifting over the winner, and burst pieces cut as glass shards in ruby, cobalt, amber and emerald.
- A card turning over in flight shows a weathered-lead side (`--card-edge-color`). The faces are opaque, but the theme still clips `.animated-card-edge-window`: it is the theme `card-flip-geometry.spec.ts` uses to keep that path covered.

## Improvement Ideas

- **Light through the window on hover.** A slow brightening of a face's light layer on hover would make the glass feel lit from behind during normal play.
- **Grisaille detail on the back.** Painted grisaille lines (foliage, hatching) on the rose's petals would bring the back closer to real 13th-century glass, if it stays legible at 46 px.
- **Panel variants per value.** Today the three ranges share one piece layout around their medallion; a slightly different fan per value would add variety without losing the range cue.
