# Nordic

## Document Contract

- Purpose: describe the `theme-nordic` look and record improvement ideas.
- Audience: contributors maintaining the Scandinavian folk-art theme.
- Source of truth: [../../apps/web/src/themes/nordic.css](../../apps/web/src/themes/nordic.css) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Tactile & Crafted
- **Label / icon:** "Nordique" / `Snowflake`
- **Role:** Scandinavian folk art — a red-and-white knitted jumper, Selbu stars, a Dala horse and straw Yule goats. It replaced the grey "Laine" theme (`theme-wool`, migrated to `theme-nordic` by `themeMigration.ts`) and keeps its knitwear, with a palette and a story.

## Palette & Typography

- Knitwear red `#b3202c` (deep `#7a1119`, madder `#6e0f17` for primary buttons) on undyed cream `#f8f0e2`, with Dala paint accents: blue `#234f8c`, fir green `#2b6a44`, ochre `#e3a531`.
- Card numbers by group: 1–4 fir green, 5–8 blue, 9–12 red.
- `--background` is the cream, not the red: outline buttons (`bg-background`) sit on it and stay readable on the red jumper. `--theme-color` is the red, so the body, `<meta theme-color>` (browser chrome) and the PWA status bar all match the page.
- Anything drawn straight on the body gets a cream surface: the status line's label, the version badge and the online connection icon (`online-status-strip`), whose red, green and madder would melt into the jumper.
- Typography: Fraunces (soft, black weight) for card numbers, zone labels and the status line.

## Current Features

- Body is a red jumper: a tile of cream Selbu (eight-pointed) stars with single-stitch "lice" (`textures/nordic-knit.svg`), muted by a red wash, under fine stitch columns.
- Player and centre zones are cream wool panels with a knitted red-and-white border along the top and a solid offset shadow.
- The status line is a cream label sewn onto the jumper (dashed running stitch).
- Card fronts are cream with a red running stitch just inside the edge.
- Card backs are a red Fair Isle swatch: a Selbu star (`textures/nordic-star.svg`) between two cream checker bands.
- The Skip-Bo card is a Dala horse (`textures/nordic-dala.svg`) above the word "Skip-Bo"; its corner value is hidden.
- Victory: the Dala horse is the emblem, straw Yule goats (`textures/nordic-goat.svg`) drift across the winner's zone and the burst pieces are woven hearts.
- A card turning over in flight shows the cream felt in shade as its side (`--card-edge-color: #cdb48c`) and is one pixel thicker than the default slab (`--card-thickness`: 3px, 4px on desktop).

## Improvement Ideas

- **Kurbits flowers.** A painted-wood variant (dark blue planks with kurbits flowers in the corners) was prototyped alongside the knit and set aside; it could come back as a second palette.
- **Snowfall on victory.** A slow drift of knitted snowflakes over the whole board on a win, honouring reduced motion.
- **Cross-stitch on active turn.** An animated dashed border on the active player's zone, a running stitch being sewn.
