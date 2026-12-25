# Azulejos

## Document Contract

- Purpose: describe the `theme-azulejos` look and record improvement ideas.
- Audience: contributors maintaining the Portuguese-tile theme.
- Source of truth: [../../apps/web/src/themes/azulejos.css](../../apps/web/src/themes/azulejos.css) and its textures `apps/web/src/themes/textures/azulejos/*.svg` for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Tactile & Crafted
- **Label / icon:** "Azul" / `Grid2x2` (the key, CSS class and file names stay `azulejos`)
- **Role:** Portuguese glazed tiles in the Lisbon blue-and-white tradition. The table is a wall of painted tiles; every card is a single glazed tile, its value group told by the pigment it is painted in.
- **History:** it was the notebook « Papier » theme (`theme-paper`) until its redesign. A saved `theme-paper` choice is rewritten to `theme-azulejos` at load (`src/lib/themeMigration.ts`); Sentry's `theme.active` history before the rename is under `theme-paper`.

## Palette & Typography

- Cobalt `#1f4c9c` / deep cobalt `#12316b`, tin-white glaze `#fbfaf6` (shade `#eceae2`), ochre `#d39a22` (Skip-Bo frame, victory), deep ochre `#b0730f` for the selected card and the active-turn ring (3.7:1 against the wall and the glaze, over the 3:1 a state indicator needs), fired clay `#c98e66` (the side of a flipping card), light cobalt `#8fa9d6` for the inner frame lines.
- Value groups are the three classic glaze pigments, so they tell apart at a glance: cobalt `#1f4c9c` for 1–4, ochre `#a35d06` for 5–8, manganese `#6a2c5a` for 9–12.
- `Fraunces` 700–800 for card digits and headings, `Nunito Sans` for body text and the vertical zone labels (a narrow sans keeps the labels from widening the zones, so the board wraps as in every other theme).

## Current Features

- Body is a wall of 96px tiles (72px under 640px) on a fixed layer, under a glaze-white veil so the board reads first. The quarter rosettes on each tile's corners join into whole rosettes across four tiles. The tiles are drawn by [`generate-azulejos.mjs`](../../apps/web/scripts/generate-azulejos.mjs).
- Player and centre zones are glazed panels with a painted double frame (cercadura): a 2px cobalt border and inset lines in glaze and light cobalt. The border stays 2px: a 3px one made the phone board wrap differently.
- The status line sits on a small glazed cartouche with the same double frame.
- Number faces: glaze with a glossy highlight top-left. A painted ornament (`azulejo-card-ornament.svg`, used as a mask) draws a double frame, quarter rosettes in the corners and two edge dots in the colour of the value group (`currentColor`, which `card-range-*` sets). The corner value sits on a small glazed label over the frame.
- Card backs are six small tiles, white rosettes on cobalt (`azulejo-back.svg`).
- The Skip-Bo wildcard is a deep cobalt tile with the same ornament painted in ochre.
- Victory: a large rosette tile as the emblem, small rosettes and lozenges as the pattern, cobalt / ochre / white / light-cobalt confetti.
- A card turning over in flight shows the fired clay under the glaze (`--card-edge-color`).
- The glaze is a few points shy of white, so the shared brighten filters (play, draw, completion, reshuffle) are scaled down to keep a moving card from flashing white.

## Improvement Ideas

- **A polychrome variant.** A warmer wall (cream glaze, ochre and green rosettes, terracotta grout) was prototyped next to the blue-and-white one; it could come back as a seasonal look.
- **A tile frieze above the board.** A row of border tiles (cercadura) along the top of the page, as on a Lisbon façade.
- **Crackle on old tiles.** A faint craquelure over the glaze of the wall, never on the cards.
