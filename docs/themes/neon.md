# Neon

## Document Contract

- Purpose: describe the `theme-neon` look and record improvement ideas.
- Audience: contributors maintaining the neon-sign theme.
- Source of truth: [../../apps/web/src/themes/neon.css](../../apps/web/src/themes/neon.css) for current behavior. Improvement Ideas below are non-normative.
- When to update: when the CSS changes, when ideas are adopted, or when the theme is retired.

## Identity

- **Category:** Retro & Vintage
- **Label / icon / badge:** "Néon" / `Lightbulb` / `UPDATED`; featured at the top of the picker.
- **Referent:** a 1950s roadside motel sign at night. Real neon: bent glass tubes, electrodes, painted-out returns, riveted sheet-metal cabinets on a brick wall. No real brand or sign; the pictograms and words (VACANCY) are generic.

## Palette & Typography

- Wall `#120a0b` (also `--background`, for the iOS status bar), chrome in sheet-metal greys (`#17181c`, `#26282e`), primary `#c2185b`, titles and the active cabinet in pink tube `#ff7cc0` / `#ff5fb0`.
- Gases, in `--neon-*` tokens: red neon `#ff4b3a` (1–4), argon blue `#49c6ff` (5–8), green `#5dff9b` (9–12), pink `#ff5fb0`, sodium `#ffc23d`.
- Card face: a black-painted panel `#121316` in an aluminium channel `#34373d`, 5px radius. The digit colours are the pale core of each tube (`--card-g1..3`: 9.5, 13.5 and 16:1 on the panel); the glow is the gas colour around it.
- Typography: **Tilt Neon** for digits, corner numbers and sign words; **Neonderthaw** for the Skip-Bo script. Both are loaded from Google Fonts in `src/index.css`, with `system-ui` and `cursive` fallbacks.

## Current Features

- **Background:** a brick wall (`textures/neon/brick.svg`) under two still halos (pink and blue), a vignette, and a wet sidewalk at the bottom (`body::after`) with blurred streaks of reflected light. Nothing moves.
- **Zones:** each player area and the centre is a painted sheet-metal cabinet with four rivets and a faint brushed grain (`.bg-layer`), casting a shadow on the wall.
- **Active turn:** the cabinet's tube (`::after`) lights pink. It strikes with a few stutters (`neon-strike`, 700ms), then the worn tube blinks out for a moment about every nine seconds (`neon-worn-tube`). Opacity only, and none of it under reduced motion.
- **Number faces:** the digit is a lit tube with a static four-layer glow; two electrode caps sit under it, and 10–12 have a painted-out return between the two digits. The corner shows a sign pictogram per value (`textures/neon/01-star.svg` … `12-crown.svg`: star, arrow, cocktail, coffee, palm, moon, cactus, pool, key, heart, note, crown), each drawn as halo, tube and white core without any `filter`.
- **Card back:** the same sign by day — green enamelled sheet metal with a pressed frame, four rivets and the star and arrow tubes switched off (`textures/neon/card-back.svg`). The side of a card turning over in flight is bare aluminium (`--card-edge-color: #8d939b`).
- **Skip-Bo:** the motel's own sign — "Skip-Bo" in a pink script tube over NO / VACANCY, with NO switched off. NO and VACANCY are generated content, so the DOM text and the accessible name stay. The corner name only shows on a card buried in a discard pile.
- **Selection:** a sodium tube round the card (`--selected-shadow`). **Drop target:** argon blue (`--can-drop-shadow`), apart from the pink of the active cabinet.
- **Victory:** the winner's tube burns a steady green; an atomic starburst (`textures/neon/star.svg`) in the middle; a chaser of bulbs (`textures/neon/bulbs.svg`, masked to the edge of the cabinet) that steps lit and dim bulbs round it (it stands still under reduced motion); confetti cut from lit tube in green, pink, blue and sodium.
- **Performance:** no card carries an animation, at rest or in flight, and nothing animates `filter`, `text-shadow` or `box-shadow`. The only loops on screen are the worn tube (one element's opacity) and, on victory, the bulb chaser and the shared confetti burst (`victoryPieceBurst` in `styles/victory.css`, transform and opacity; hidden under reduced motion).

## Improvement Ideas

- **A MOTEL sign in the décor.** A small "MOTEL" on the wall that flickers now and then (desktop only), as the old plan's alternative to the worn cabinet tube.
- **Glass supports.** Draw the clips that hold the tube on the panel more clearly; kept discreet for now because they add noise at 46px.
