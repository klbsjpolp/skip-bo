# Minecraft

## Document Contract

- Purpose: describe the `theme-minecraft` look and record improvement ideas.
- Audience: contributors maintaining the blocky / voxel theme.
- Source of truth: [../../apps/web/src/themes/minecraft.css](../../apps/web/src/themes/minecraft.css) and the texture assets in [../../apps/web/src/themes/textures/](../../apps/web/src/themes/textures/) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Tactile & Crafted
- **Label / icon:** "Minecraft" / `Blocks`
- **Role:** Voxel / pixel-art identity. The only theme that enforces `image-rendering: pixelated` and `border-radius: 0` globally.

## Palette & Typography

- Earthy pixel palette: dark brown `#3d2e1e`, gray `#8c8c8c`, white `#e6e6e6`, neon green `#9adf5a`, cyan `#37ceff`.
- Card front `#e5e5e5`, card back `#8c8c8c` (both overridden by textures).
- Typography: two pixel fonts (OFL, self-hosted in `src/styles/fonts.css`). **Tiny5** for all UI text, with `font-synthesis: none` (one weight; a synthesised bold smears its pixel grid). **Press Start 2P** for card values only, at multiples of its 8px grid (16px on the phone card, 24px on desktop, 8px corners) so its pixels land on screen pixels: Tiny5's thin digits blurred at card size (9 read as 3), and Pixelify Sans, tried first, drew 2 like 8.
- Text carries the game's drop shadow: the glyph again a quarter as bright, one font pixel down and right (`0.125em` on card values, `0.1em` on the turn prompt and headings, `1px` on buttons).

## Current Features

- Buttons that paint a surface are bevelled like the game's menus: a black outline, a light top-left edge and a dark bottom-right one. Hover turns the outline white; pressing, a selected toggle (`aria-pressed`) or an open trigger (`aria-expanded`) flips the bevel. Ghost and link buttons stay flat. The focus ring's variables lead the `box-shadow` list so it survives.
- Every element has `border-radius: 0` (enforced on all children via `!important`) — no rounding anywhere.
- Body background uses a `dirt.webp` tile; playable areas use `grass.webp`; empty card slots use `wood.webp`, with "Vide" small and dark as if carved into the planks so an empty slot recedes; card faces use smooth `stone.webp`, a quiet surface the values read against (they were on the busier `cobblestone.webp`, swapped for legibility), and card backs use `cobblestone.webp`.
- Ambient particles drift slowly across the body background as tiny 4×4px squares in XP green, redstone red, and portal purple via fixed CSS layers behind the board. The ones over the player and center areas drift on a 40s / 56s cycle and peak at 0.7 / 0.48 opacity (they used to cycle in 5s / 8s at full opacity, and pulled the eye off the cards). The drift keyframes animate `opacity` themselves, so a static `opacity` on the layer is overridden while they run: the layer sets `--minecraft-particle-peak` instead, which the keyframes multiply by. The body layers leave it unset (1), so their declared 0.2 / 0.14 only applies under reduced motion.
- Active player area is framed in emerald: a checker of two greens, two 5px squares per 10px tile (`--minecraft-active-border-tile-size`), with a black inner line, a dark green outer one and a stepped drop shadow. It replaced a `netherite` texture that barely stood out from the dirt.
- The selected card wears the hotbar's selection frame: a thick white square outlined in black (`--selected-shadow`), with a black border. `--selected-border-color` stays light green, for drop targets.
- Dialogs look like the game's GUI: a light grey (`#c6c6c6`) bevelled panel with dark text and headings without a drop shadow, sections sunk into it, and stone-grey buttons with white text. The dialog redefines the `--color-*` tokens on itself (`--title-color` would not reach the headings: the `@theme` binding resolves at `:root`). The close button's grey (`#5f5f5f`) is the lightest that keeps white text at 4.5:1.
- Skip-Bo card layers `obsidian.webp` with `diamond.webp` overlay, and an enchantment glint: a violet band (`mix-blend-mode: screen`) sweeps across it every 3.2s, moved by `transform` only on a pseudo of `.card-inner-2`. Off under reduced motion.
- Card backs include a sword overlay.
- Victory burst uses a Minecraft firework star animation: 3 rockets fire in sequence, each ascending as a thin vertical spark trail, flashing at peak, then bursting into a 12-particle star spread in XP green / redstone red / portal purple / diamond cyan, before drifting down with gravity and fading. Piece colors override `--victory-piece-1/2/3/4` to match the ambient palette.
- All textures are 80×80px webp, rendered pixelated.
- A card turning over in flight shows a side of white stone (`--card-edge-color`), bright on grass and dirt but only about 2.3 to 3:1 against the wood planks, and is one pixel thicker than the default slab (`--card-thickness`: 3px, 4px on desktop).

## Improvement Ideas

- **Break-block animation on card play.** When a card is played, a quick 3-frame "cracking" overlay (small SVG or CSS art) then disappear could mimic block-breaking. Should respect the shared animation gate to avoid stacking.
- **Biome-based player tinting.** Human player area uses grass biome; AI player area could use a different biome (e.g. desert, nether, snow) so the two sides feel like distinct worlds rather than the same field.
- **Iconic drop indicator.** The drop indicator could render as a tiny pickaxe or a block outline, matching the theme's gaming vocabulary.
