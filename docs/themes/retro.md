# Retro

## Document Contract

- Purpose: describe the `theme-retro` look and record improvement ideas.
- Audience: contributors maintaining the 1970s-kitchen theme.
- Source of truth: [../../apps/web/src/themes/retro.css](../../apps/web/src/themes/retro.css) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Retro & Vintage
- **Label / icon / badge:** "Rétro" / `Radio` / `UPDATED`; featured at the top of the picker.
- **Referent:** a Québec kitchen of the 1970s — patterned wallpaper, laminate counters with aluminium trim, a pendant lamp, and a backsplash of decorated ceramic tiles. The tile art follows real period tiles (cream or white glaze, a thin inset frame line, a motif screen-printed in flat colour with a dark outline, plain or patterned series tiles in between). No brand or real product is shown: every object is drawn generic.

## Palette & Typography

- The earlier 70s palette, kept: coral `#e76f51`, mustard `#e9c46a`, teal `#2a9d8f`, slate `#264653`, plus gold `#e9b44c`, grout brown `#6b3d22` and the printed outline `#3b2414` (`--retro-grout`, `--retro-ink`).
- Wall `#f3e3c0` (also `--background`, for the iOS status bar); primary a deep teal `hsl(174 65% 26%)`; titles and the turn prompt in slate.
- Card face: cream glaze `#f8eedb`, 5px radius, a 3px grout-brown offset shadow that reads as the tile's thickness. Digits in the dark glaze of their group (`--card-g1..3`: teal `#1d6a63` 5.5:1, burnt orange `#a9461b` 5.1:1, brown `#5b3a1e` 8.8:1).
- Typography: **Fraunces** (OFL) at weight 800–900 with its `SOFT` axis at 100 — the round, heavy lettering of the era — for digits, corner numbers, titles and the Skip-Bo dial. Loaded from Google Fonts in `src/index.css`, with Georgia as fallback.

## Current Features

- **Background:** interlocking-circle wallpaper (`textures/retro-wallpaper.svg`, colours pre-blended into the cream wall) under a soft light from the top.
- **Zones:** laminate edged with aluminium trim (a grey border with a darker line on each side) — pale teal for each player's counter, mustard for the table in the centre, both with a fine speckle (`.bg-layer`).
- **Active turn:** an orange pendant shade hangs over the middle of the counter and its warm pool of light comes on (`.player-area::after` and `.bg-layer::after`, opacity eased with the area's 0.6s transition), with a coral outline round the counter.
- **Number faces:** each value is a decorated tile (`textures/retro/01-percolator.svg` … `12-daisy-pot.svg`: percolator, toaster, mushroom canisters, hand mixer, fondue pot, rotary phone, record player, rooster, macramé planter, lava lamp, ceramic owl, daisy pot), glazed teal for 1–4, coral for 5–8 and brown for 9–12, with mustard and white accents. The object sits in the top of the tile, the digit below it, inside a frame line in the group colour (`.card-inner-2::before`).
- **Card back:** a gold series tile with a coral four-petal flower; brown quarter-circles at its corners meet as a rosette from one card to the next (`textures/retro-tile.svg`, a square the width of the card, shifted so a whole flower sits in the middle). The side of a card turning over in flight is grout brown (`--card-edge-color`), the colour of the offset shadow, so the two meet without a seam.
- **Skip-Bo:** a transistor radio (`textures/retro/skipbo-radio.svg`) with "Skip-Bo" shown in its dial window. The DOM text is restyled, not hidden, so the accessible name stays.
- **Empty slots:** a dashed brown outline on the laminate, like a tile not laid yet.
- **Selection:** the tile lifts with a teal offset shadow and border. **Drop target:** dark mustard.
- **Victory:** a brass sunburst clock (`textures/retro-sunburst-clock.svg`) on the winner's counter, drifting daisies (`textures/retro-daisy.svg`), and confetti as little square tiles in coral, mustard, teal and cream.
- **Performance:** nothing is animated on the cards, at rest or in flight; the faces are static images and a border. The only transitions are the lamp's opacity; on victory, the shared pattern drift and confetti burst (hidden under reduced motion).

## Improvement Ideas

- **A pictogram in the corner.** A tiny version of each tile's object next to the corner number, as F1 does with its team logos, so a buried card in a discard pile shows its object too.
- **The lamp's cord.** Draw the cord above the shade, up to the top of the counter.
