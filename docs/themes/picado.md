# Picado

## Document Contract

- Purpose: describe the `theme-picado` look and record improvement ideas.
- Audience: contributors maintaining the papel-picado theme.
- Source of truth: [../../apps/web/src/themes/picado.css](../../apps/web/src/themes/picado.css) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Tactile & Crafted
- **Label / icon:** "Picado" / `Flower2`
- **Role:** Mexican papel picado (cut-paper banners). A black-lacquer table edged in gold leaf, under a garland of pierced paper flags, with every card value printed on its own vivid colour.

## Palette & Typography

- Black table `#141113`, lacquer zones `#1e1a1d`, bone text `#f6efe2`, gold leaf `#c9a15a` / `#ecd39a`.
- Twelve face colours, one per value, each deep enough for a white digit to clear the 3:1 readability threshold: 1 violet, 2 marigold ochre, 3 magenta, 4 green, 5 red, 6 teal, 7 rose, 8 lime, 9 blue, 10 orange, 11 indigo, 12 cacao — ordered so consecutive values never share a hue family. `--card-g1..g3` are still set for the contract.
- `Rye` (ornamental Tuscan) for headings and the Skip-Bo wordmark, `Alfa Slab One` for card digits, `Outfit` for body text.

## Current Features

- Body tiles a papel picado garland ([`textures/picado-garland.svg`](../../apps/web/src/themes/textures/picado-garland.svg)) along the top edge, over a black ground with a faint gold glow.
- Number faces: solid value colour (per `[data-value]`), a black four-petal lace pattern at 30 % opacity, a punched-hole border along all four edges, and a plain blurred plate behind the digit so the lace never crosses it. Digits are bone white with a thick black stroke and drop shadow.
- Card backs are gold leaf punched with black diamonds, with a black medallion and a gold star.
- The Skip-Bo wildcard is a cempasúchil (marigold) on black ([`textures/picado-marigold.svg`](../../apps/web/src/themes/textures/picado-marigold.svg)), with the wordmark set in Rye.
- Selection is gold, drop targets are magenta, the active player gets a gold ring and a perforated gold edge along the top of its zone.
- Victory drifts the garland over the winner area with the marigold as emblem; burst pieces are little flags with a zigzag hem.
- A card turning over in flight shows a gold-leaf side (`--card-edge-color`); the black stock itself is invisible on the black table.

## Improvement Ideas

- **Gently swaying garland.** A slow rotation on individual flags would need them as separate elements; today the garland is one background tile.
- **Seasonal variant.** A Día de los Muertos variant with calaveras on the Skip-Bo card.
