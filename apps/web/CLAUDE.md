# web app

React/Vite PWA. XState v5 drives the turn loop; game state is owned by `game-core`.

## Turn Flow (XState machine)

`src/state/gameMachine.ts`

```
setup → humanTurn → botTurn → finished
         ↳ drawing → selectingCard → waiting
                       botTurn: computing → playing → discarding
```

## Animation Gating

`src/services/animationGate.ts` serializes all effects.
All AI animation, draw animation, and pile-completion effects pass through this gate.
Animation services live in `src/services/`.

## Card Flight And Flip

`src/components/AnimatedCard.tsx` renders every card in flight; the maths is in `src/utils/cardFlip.ts`.

A flight that changes side (`sourceRevealed !== targetRevealed`: an opponent's card leaving its hand, the local draw, and every Retrait card a Remélange pours back into the Pioche — the one flight that turns face down) turns over as a **slab** — both faces mounted for the whole flight, edge layers behind them, a shadow piece — driven by one WAAPI animation per piece over the middle of the travel. Nothing is 3D and no React state changes while the card flies. A card turning face up (a draw, the AI's plays and discards) turns with its left edge toward the viewer: the side of the slab shows on the left of the face it leaves with, then on the right of the face it lands on. A card turning face down (a Retrait card) turns the other way, the exact time-reverse of a draw: its right edge comes toward the viewer, and the side shows on the right first, then on the left (`FlipTurn` and `flipTurnFor` in `cardFlip.ts`; a product decision). Where a Retrait card flies left to the Pioche (desktop, tablet, phone in landscape) it therefore rolls with its travel, its trailing edge passing over its leading one; on a phone in portrait it flies straight up and either way looks the same. The turn is part of the `Slab` every keyframe builder takes, so every piece follows it — the faces, the edge layers, glass's edge window and its stack, the 89° clamp and the two keyframes at 0.5 — and none can turn on its own; the shadow is centred and as wide either way, so it is the same for both. A card turning face up is keyframed exactly as before the turn existed. One theme shows the turn: retro's opaque offset shadow, at the bottom right of `.card`, covers most of the side while it shows on the right — now in the first half of a Retrait card's flip, as it does in the second half of a draw's. Held at 0.3 of the flip, a median row of the side is painted 0.7 of its 2.4px on the desktop board and 0.1 of 1.6px on the phone; from 0.4 to 0.6, where the card is slowest, most or all of it.

- The tempo is `doubleSurge` in `cardFlip.ts`: one continuous curve, a surge in each half of the flip and a slowdown between them, while the card is edge-on. That slowdown is the point — it is when the thickness is seen — and it is a slowdown, not a stop: `DOUBLE_SURGE_MID_SPEED` is the speed there as a multiple of the mean (0 would stop the card, 2 would not slow it). `FLIP_KEYFRAME_SAMPLES` is derived from the curve and holds for any mid speed from 0 to 2; a different curve needs the count derived again, and the unit test that justifies it says so. Its 0.25px bound is on the _width_ of each piece, which is off by twice what either of its edges is.
- How long the thickness is on screen depends on how long the flip lasts, not on the curve. `flipWindowFor` in `cardFlip.ts` works that out from the flight's duration: 40 % of the flight (`FLIP_WINDOW_FRACTION`), at least 240ms (`FLIP_MIN_DURATION_MS`), never more than the flight, and centred on it — so the face changes at mid-flight whatever the duration. The two rules meet at 600ms: the minimum stretches every flip of a shorter flight, and from 600ms up the flip is 40 %. A flight lasts 300 to 800ms, by distance. The face is under 15 % of the card for 15.8 % of the flip and under 30 % for 25.6 %. A flight is dated on a frame (its first frame shows it at 0ms), so on a screen of a given refresh rate a given duration always shows the same frames — these are counts, not averages:

  | Flight                 | Flip           | 60 Hz: frames with the face under 15 % / under 30 %                                                                                                       | Face width in those frames (% of the card) | With a minimum of 200ms                                                       | With a flip of 40 % alone |
  | ---------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------- |
  | 300ms                  | 30ms to 270ms  | 3 / 3                                                                                                                                                     | 34, 13, 2, 13, 34                          | 1 / 3: 45, 16, 2, 16, 45                                                      | 1 / 1: 34, 2, 34          |
  | 400ms                  | 80ms to 320ms  | 3 / 3                                                                                                                                                     | 34, 13, 2, 13, 34                          | 1 / 3: 45, 16, 2, 16, 45                                                      | 1 / 3: 22, 2, 22          |
  | 500ms                  | 130ms to 370ms | 3 / 3                                                                                                                                                     | 34, 13, 2, 13, 34                          | 1 / 3: 45, 16, 2, 16, 45                                                      | the same as 200ms         |
  | any other 301 to 599ms | 240ms          | 3 / 3 when the middle of the flight is within 2.2ms of a frame (78 of these 297 durations); otherwise 2 / 4, or 2 / 3 (18 of them; 12 on the exact curve) | 350ms: 48, 22, 6, 6, 22, 48                | 1 / 3 on 21 of them, 3 / 3 on 9 (10 on the exact curve); otherwise 2 / 3 or 4 | 1 to 3 under 15 %         |
  | 600ms                  | 180ms to 420ms | 3 / 3                                                                                                                                                     | 34, 13, 2, 13, 34                          | the same                                                                      | the same                  |
  | 800ms                  | 240ms to 560ms | 3 / 5                                                                                                                                                     | 41, 22, 9, 2, 9, 22, 41                    | the same                                                                      | the same                  |

  The counts are those of the keyframes the browser plays (`FLIP_KEYFRAME_SAMPLES` of them, joined by straight lines); the exact curve differs only where a frame falls a hair from 15 or 30 %. They count the _face_. What a viewer sees is the face plus the side of the slab, so the painted silhouette is wider: on the phone's 46px card and 2px slab, the frames of a 300ms flight around edge-on are painted 38, 17, 6, 17 and 38 % of the card wide (a screencast reads 39, 17, 7, 17, 39) — one frame under 15 % but three under 20 %, where a minimum of 200ms painted 49, 20, 6, 20, 49: one under 20 %.

  What the minimum buys at 60 Hz: the face is under 15 % of the card for 37.9ms of a 240ms flip, more than two frame periods (33.3ms), so every flight shows it that narrow in at least two frames whatever its phase. A flight whose middle lands on a frame shows three, with the frames either side of edge-on at 13 % of the card — 300, 400 and 500ms all do, and a third to a half of the AI's discards on a phone are exactly 300ms. Under a minimum of 200ms the band lasted 31.6ms, less than two frame periods, and those flights showed one frame under 15 %, its neighbours at 16 %. A flip of 212ms is the least that gives two frames at any phase, but it puts the neighbours of a frame on edge-on at 14.9 %, a knife edge; 240ms puts them at 13 %. At 120 Hz a 300ms flight shows 5 frames under 15 % and 7 under 30 %; at the 17.9ms headless Chrome often runs at, it shows 2 / 4 — a headless count is not what a 60 Hz screen shows. `FLIP_MIN_DURATION_MS` and `DOUBLE_SURGE_MID_SPEED` are both product decisions, not knobs to tune for a frame count.

  The minimum applies to every flight under 600ms, and which flights those are is a matter of layout. Measured in early turns of games in 5 to 11 themes — retro's flights are the longest, metro's among the shortest (ranges, not a census):

  | Board                        | AI discard                                                                                                   | Card the AI plays from its hand                            | Human draw (by slot)                                                                                                                    | Retrait card back to the Pioche (Remélange)      |
  | ---------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
  | phone, 390 to 430px wide     | 300 to 480ms — a third to a half exactly 300ms — but 517 to 546ms for its last hand card onto its first pile | 386 to 546ms                                               | 480 to 716ms: slots 0 and 1 under 600ms, slot 2 too but in retro (607ms), slot 3 at 594 to 655ms on either side, slot 4 at 659 to 716ms | 300ms: 70 to 96px straight up (96 in retro)      |
  | phone in landscape, 844x390  | 773 to 800ms                                                                                                 | 300 to 361ms                                               | 357 to 581ms by theme, all under 600ms                                                                                                  | 667ms: 334px to the left                         |
  | tablet, 768x1024             | 477 to 800ms                                                                                                 | 300 to 391ms                                               | 354 to 592ms by theme, all under 600ms                                                                                                  | 667ms: 334px to the left                         |
  | desktop, 1024 to 1920px wide | 800ms (513 to 800ms at 1024x768)                                                                             | 332 to 655ms; under 600ms but from the far end of its hand | 498 to 800ms: slot 0 at 498 to 542ms and slot 1 at 559 to 597ms under 600ms, the others 646ms and over                                  | 800ms: 516px to the left (1024x768 to 1920x1080) |

  A Remélange flies every Retrait card, top card first, one every `RESHUFFLE_SPREAD_MS / (cards - 1)` clamped to 20 to 100ms (`getReshuffleGap`), so its slabs are in the air together: about the flight's duration over that gap. A Retrait of 12 cards leaves one every 73ms — 4 or 5 in the air on a phone, 9 or 10 on a tablet, 11 on the desktop board; one of 24, every 35ms — 8 or 9, 19 or 20, 23; one of 41 or more, every 20ms — 15, 33 or 34, 40. The debug button Drain deck makes one of about 90 cards, and the departures run late and in bunches under the load, so the measured peaks for it are higher: on an otherwise idle laptop 17 to 22 on a phone, 34 to 37 on a tablet, 35 to 48 on the desktop board; with other heavy jobs on the machine 32 to 50, 39 to 84 and 38 to 50 (main, with its flat flights: 21 to 47, 43 to 80 and 33 to 54). Those count the flying roots at each animation frame; counting them on every DOM change also takes in cards that have landed but are not yet removed, and gives more. Each is a whole slab: two faces, the edge layers, a shadow. When frames come far apart a sample at each frame misses cards: at four times CPU throttling, with a performance trace running, frames came up to 0.9 to 2.2s apart and the samples read 2 to 6 cards in the air where a sweep over each travel's own interval (its `startTime` to `startTime` plus its duration) counted 17 to 41. Count with such a sweep.

  What a stretched flip looks like at both ends, so that nobody mistakes it for a bug: on a 300ms flight the flip starts 30ms after take-off and ends 30ms before landing. At 60 Hz the first frame with a visibly narrower face is 83ms in, at 87 % of the card, while the card's box still overlaps the slot it left by a fifth to a half; the next, 100ms in, is at 63 %. Nothing new shows through — that slot is an empty placeholder from take-off. Coming in, the face is at 87 % 217ms in with 5 to 7px to go and at 98 % with 3 to 4px; the edge layers are gone from 283ms, a fifth of a pixel from the pile, so the card is flat for one or two frames before it lands (two to four with a minimum of 200ms). A short draw (357 to 448ms on a tablet or a phone in landscape) turns well clear of the deck and is flat for its last 2 to 3px.

- Every piece of a flipping card — both faces, each edge layer, the shadow, and the edge window and its stack where a theme clips it — takes its delay and its duration from **one** `flipWindowFor` call, through `animatePiece`. Do not time a piece on its own, even with the same formula: from 600ms up a piece timed at 40 % of the flight gets the same numbers as the others, so a piece left behind only comes apart from them on short flights, where nobody looks. The unit tests check each family of pieces, every edge layer one by one, for each kind of flight that turns over (AI play, AI discard, draw into the hand, Retrait card into the Pioche), on 2, 3 and 4px slabs and on all six mounted layers, on flights on both sides of 600ms, two of them between 500 and 600ms; and that the helper is asked once per flight and its answer, one no piece could work out for itself, given to every piece — on every duration a flight can have (each whole millisecond from 300 to 800, which is what `calculateAnimationDuration` hands out), not on a few samples: a private copy kept to flights of 556 to 599ms passed a check run at 300, 550 and 640ms.
- The mid speed has one default, on `doubleSurge`. The other helpers take an optional `mid` and hand it on untouched; do not give them a default of their own, it would be one the app never uses.
- `tests/ui/card-flip-geometry.spec.ts` restates the curve and the flip window (`flipWindowOf`) instead of importing them, so that the app is not graded against itself, and compares the restated window with the timing the browser holds for each piece (`getComputedTiming()`). Change the tempo or the window in both places, in one commit. Its instants are fractions of the flip, not of the flight. It measures the AI's discard and the human's draw back into the slot it discarded from, one flight on each side of 600ms on either project (`BOTH_SIDES_OF_THE_RULE`): on the mobile project a short AI discard (300 to 546ms) and a draw into the last slot (659 to 675ms in the spec's five themes; the slot before it, 594 to 611ms, is on either side), on the desktop project an AI discard of 800ms and a draw into the first slot (498 to 526ms). A test of its own measures a Remélange's last Retrait card on each project (300ms on the phone, so stretched; 800ms on the desktop board): the sides it leaves with and lands on, front then back, the tilt it leaves at, that the Pioche starts to shuffle only once that card's travel has finished, and that the four cards dealt from the reshuffled Pioche leave only once the shuffle is over, each no sooner than its place in the stagger counted from the end of the shuffle and at least half a stagger after the one before, although that card was held up. It adds 10 tests of 15 to 35s each on a lightly loaded machine, about a minute per run on four workers. Run it on a machine doing nothing else heavy (no whole-suite Vitest run, no other Playwright batch): under heavy load its tests fail for reasons of their own — `page.goto` aborted, the app not shown in time, the 120s test timeout — and the Retrait tests took up to 94s. Every flight the spec measures must turn its own way — the discard and the draw with their side on the left and then on the right, the Retrait card on the right and then on the left — and have its edge layers cut like the face it leaves with and mirrored from mid-flip. It measures no AI play: the unit tests time those. It waits for an AI discard of the wanted length, passing the turn again if it has to, and it fails if a change of layout leaves one of those flights on the wrong side of 600ms: the rule is then no longer measured on both sides. Run both projects all the same: each has its own layout. The unit tests are what guard the exact minimum and that nothing jumps at 600ms (the spec's stretched flights are 300 to 546ms, so it cannot see a flip that keeps 40 % from there to 600ms), that nothing jumps at 500ms either (the only flight of the spec between 500 and 600ms is the desktop draw, at 501 to 512ms, and only by chance: one of 498ms would let a rule that took 40 % from 500ms pass), and the exact mid speed and the sample count; the spec only sees a mid speed that is off by 0.05 or more, or a sample count cut by half. `pnpm typecheck` does not look at `tests/ui`: running a spec is its only check.
- Put new flight logic in `cardFlip.ts` as pure functions. jsdom has no Web Animations API, so the component's animation path only runs under the stub in `AnimatedCard.test.tsx`.
- Both faces are in the DOM for the whole flight. The face the card lands on is `aria-hidden`, and so is the face it leaves with when it is revealed and turns away (a Retrait card): such a flight has nothing in the accessibility tree.
- A theme that cuts its cards (`clip-path` on `.card`: origami) gets the side of the slab cut the same way without a rule of its own: the edge layers take the outline of the face the card leaves with, and from mid-flip they are drawn mirrored (`edgeLayerTransform` with the end face: a negative `scaleX`, the box unchanged, which is what `rotateY` past 90° projects to). The back must be cut as the front mirrored, as a real card's is, or the side is wrong beside the face it lands on; the geometry spec checks both. One fixed cut on the layers is right for one direction of turn only: origami's old both-corners cut left the side missing beside a Retrait card's square corner.
- An edge layer is a box stretched from its depth up to the face (`edgeLayerTransform`), not a sheet at one depth. Sheets a pixel wide and a pixel apart are a comb near edge-on: on the 46px card the board showed between them, and even overlapping ones painted only 52 to 95 % of the slab depending on where the card sat on the pixel grid. Do not "simplify" the layers back to the face's transform.
- A flying card asks the compositor for nothing beyond its animated pieces (`animated-card` in `styles/card.css`, and the flip in `AnimatedCard`): the `.card` inside each face is translated in 2D, nothing inside the faces has `will-change`, and the edge slots a slab does not use are `display: none`. The geometry spec checks all three on each flight it measures. A card at rest keeps its 3D translate and its `will-change: transform` face layers, a compositor layer each; a Remélange has dozens of cards in the air. Measured on production builds against the commit before it (a 91-card Remélange, glass and rummy on the desktop board and the phone, runs paired by repeat, 8 pairs per cell at full speed and 3 at four times CPU throttling): a flying card has 7.2 compositor layers instead of 14.6 to 14.8 on rummy, 10.2 to 10.3 instead of 13.9 to 14.2 on glass and 7.9 to 9 instead of 15.7 to 16.9 on origami. With a GPU at full speed dropped frames fell in 18 of 32 pairs and rose in none (the other 14 dropped none on either build), and the GPU process's main thread was busy 37 to 45 % less on rummy on the desktop board but only 2 to 9 % less on glass there, whose animated background keeps it near saturation. With software compositing dropped frames fell in 28 of 32 pairs and rose in 1, while raster took longer in 24 (by 7.5 % at the median). At four times CPU throttling dropped frames fell in 11 of 12 pairs with a GPU (by a fifth at the median) and in 10 of 12 in software; with a GPU the GPU process's main thread and both compositor threads were busy 24 to 35 % less, and the renderer's main thread 4.5 % less (11 of 12 pairs): it has fewer layers to update, yet it is still the bottleneck. It does not bring the slabs to main's cost: main's flat cards have 4.7 to 5.9 layers each, the slabs' renderer main thread was busy 27 to 87 % longer than main's in all 64 pairs of the four modes, and at four times throttling the slabs dropped more frames than main in 24 of 24 pairs, 1.4 to 21 times as many where main dropped any. That cost is a backlog item: [docs/backlog/card-animation-main-thread.md](../../docs/backlog/card-animation-main-thread.md) records the figures, where the time goes, the leads for bringing it down and how to measure it. Every flying card, flipping or not, is re-rasterised: no geometry moves, but the card inside a face is drawn into the face's own layer instead of compositor layers of its own, and the face's digits and border are anti-aliased differently, a sub-pixel shift of their edges with no consistent direction. Held at the 60 Hz instants of a Retrait card's flight (rummy and glass), pixels more than 64 levels apart show on at most 5 frames of an 800ms flight on the desktop board and 3 of a 300ms flight on the phone; it is not visible at real speed, only on held enlargements, and the owner accepted it. A probe that reads the pieces must skip the slots out of the layout: they have no box and a transform the browser does not resolve, and a filter on `scaleX` alone takes them for pieces at the corner of the viewport.
- After a Remélange the Pioche's shuffle (`TimedMarker` in `CardAnimationLayer.tsx`) starts once its delay is over **and** no Retrait card is left in flight, and its 250ms count from when it is shown; the cards dealt from the reshuffled Pioche (`afterReshuffle`) leave only once it is over, and a draw that has started is never held back. From the moment the Pioche is free they keep the refill's stagger: each leaves `afterReshuffleDelay` after that moment (its place after the first card dealt from the reshuffled Pioche, set by `drawAnimationService`), and never before its own delay, which a Remélange on time ends at the same moment. Released together, they all left in one frame whenever the Remélange ran late. The delays alone are not enough: dozens of departures, each on its own timer, run late, and before this order main started the shuffle while Retrait cards were still landing (on its dev build on a busy machine, with up to 26 of them in the air, 0.58s before the last one landed; once on a production build under load, 1.9s before it, before any of the 91 had left), or skipped it altogether when a stall let its start and end timers fire together. Under reduced motion no Retrait card flies: the Pioche's fade and pulse takes the place of the shuffle and likewise lasts its 300ms from when it is shown before the deal, and the refill's draws still fly (`AnimatedCard` does not read the setting). The shuffle is started, and its end timed, in layout effects: in the very commit that removes the last Retrait card. As passive effects they waited another render, 5 to 18ms on an idle page and 73 to 404ms at four times CPU throttling, and the Pioche sat still that much longer. The unit tests cannot tell the two apart (`act()` runs both before it returns): keep them layout effects. What remains between the last landing and the shuffle is that removal: each landing is removed in turn, re-rendering every card still in flight, so the last card goes only once the page has caught up. Main's flat cards are removed late in the same way, and the slabs make it longer. On production builds (rummy, a Remélange of 91 cards, medians of three runs on the desktop board and the phone): at full speed the shuffle starts 3 and 4ms after the last landing and a Retrait card is removed 19 and 5ms after it lands (main: 16 and 8ms); at four times CPU throttling the shuffle starts 78 and 59ms after the last landing and a card is removed 0.66 and 0.53s after it lands (main: 0.32 and 0.30s). The dev build is one to two orders of magnitude slower: at four times throttling its median Retrait card was removed 32 and 33s after it landed (main's dev build: 16 and 17s), and the Remélange took 40 and 39s instead of 6 and 4s. Measure it on a production build (Drain deck is on the debug strip, which only the dev build renders: a probe build has to show it), quote the median card and not only the last one — on that dev build the last card waited 0.65 and 0.77s while the median card waited 32s — and say what the machine was doing. A performance trace adds work to the main thread: take those timings from runs without one, and compare two builds only on runs paired in time, one of each in turn in the same session. On the phone the probe build's debug strip makes the page scroll (1284px tall instead of 844 when it was measured, before the strip wrapped instead of widening the page): the board stays where it is, but the background behind it moves, so compare a probe build pixel for pixel only with another probe build.
- Removal follows the **travel** animation only. Anything else started for a flight must end before `duration` and be cancelled in the effect's cleanup (StrictMode runs the effect twice in dev and in e2e).
- Never start a flight "now" by assigning `document.timeline.currentTime` as a start time: between frames that clock is as old as the last frame, and the flight begins that far in.
- `tests/ui/card-flip-geometry.spec.ts` is the only spec that sees a card in flight; `gotoApp` / `gotoFixture` hide `.animated-card`.
- When measuring a flight in a browser (that spec does all of this):
  - to see a Remélange, open the page with motion allowed (not through `gotoApp`, which asks for reduced motion: a Remélange then flies no Retrait card, the Pioche fades and pulses for 300ms in place of the shuffle, and only the refill's draws fly), press Drain deck and Fill hand Skip-Bo, and play the five wild cards on a build pile: the fifth empties the hand, and its refill of five takes the Pioche's last card and pours the Retrait back, during the human's turn, with no AI turn to wait for. On the phone board a real pointer's click on the debug strip's buttons can be taken by what is drawn over them: dispatch the click event. The last card to leave is above all the others and lands last; freeze that one to measure a pose with nothing passing over it — the shuffle and the draws after it wait for it;
  - keep the `Animation` objects from the moment the flight is frozen. `getAnimations()` drops an edge layer's animation (no fill) once it is stepped to its end, and `play()` rewinds any animation that is past its end;
  - bounding boxes say where a piece is, not that it is painted. Check `visibility` and `opacity`, and for pixels compare two shots of the same pose on two backdrops — never one shot against the board, which themes animate;
  - hold a pose for pixels with animations that are running at `playbackRate = 1e-6`, not paused. Paused poses are drawn by another path and under-report a slab that is a few pixels wide; the first shot after a seek can also be the previous frame;
  - leave the flying card's root alone while a pose is held. Hiding and showing it again between two shots (to photograph the board behind it, say) has the faces drawn afresh, and the next shots show weak pixels inside a slab that is in fact solid;
  - the card is slow and narrow from about 0.42 to 0.58 of the flip, not only at the edge-on instant: that whole stretch is what a viewer sees longest, so look at all of it;
  - measure along the card's own axes. A draw flies tilted by 5 to 8 degrees, so an upright rectangle "inside the face" also takes in the edge beside it;
  - a card that flies perfectly upright — the AI's middle card onto the pile below it — has the sides of its slab drawn on whole pixels, each up to half a pixel off: a 2.8px slab astride the grid is painted 2px wide (origami; 2.5px on rummy). Bound what is painted in pixels, as the spec does, not as a share of the slab: a share that holds for every tilted flight fails on that one;
  - how long a flight lasts is a matter of layout, not of the kind of flight alone: measure the durations before counting on "short" or "long" ones (an AI discard on a phone-sized board is 300 to 480ms, but 517 to 546ms for its last hand card onto its first pile);
  - a frame can land exactly on mid-flip — it does on every flight of 300ms or 800ms at 60 Hz — and rounding decides which face it shows. Never expect a particular face at exactly 0.5 of a running flight; expect one face. The start or the end of the flip can be a frame too (50ms into a 340ms flight, 300ms into a 360ms one, at 60 Hz): at exactly the start the edge layers already show their first keyframe, card-sized behind the face, and at exactly the end they have collapsed. Treat 0, 0.5 and 1 as boundaries (start included, end excluded, either face at 0.5), not as errors;
  - a frame count is decided by the refresh rate and the duration, not by chance: a flight is dated on a frame, so its frames fall on whole multiples of the frame period after take-off. At 60 Hz every flight of exactly 300, 400 or 500ms shows the face at 13 %, 2 % and 13 % of the card — three frames under 15 % — and a third to a half of the AI's discards on a phone are exactly 300ms; a flight of 350ms shows two, at 6 % and 6 %. A mean over random frame phases (2.3 frames for any flight under 600ms) describes no real screen. Give counts at a named refresh rate, count frames under 30 % as well, or give the widths;
  - seek a paused flight at least a few microseconds away from the bounds of its flip window: Chrome quantises animation time, and at `currentTime = end - 0.001` an edge layer (no fill) with a window delay of 30, 61.5, 127 or 137ms already shows its collapsed base style (it does on a bare `div` too);
  - when comparing a build with another on the same seeded game, the human's own hand cards are not a fair pair: the selection lift is a CSS transition sampled at a moment that depends on load, so they start up to 4px apart and their durations, and the delays of everything planned after them, differ by up to 8ms. The AI's own hand cards can be caught in a transition too (between two byte-identical trees, an AI play from its hand started 5px higher on one, and lasted 325 against 335ms). Compare AI flights whose start positions match, completions, Retrait cards and draws;
  - next to any claim that two builds paint a pose the same, show what one build paints against itself on the same seed: it is not always byte for byte the same twice. Glass, minecraft and neon animate while a pose is held (0 of 32 held shots byte-equal on glass, up to 12 levels apart), a slab a few pixels wide edge-on is rasterised differently from one run to the next (up to 238 levels on the phone), and with the refill's stagger a second draw can take off during a hold and cross the shot. Freeze more than the flight for such shots: set every other animation on the page to its start and pause it, the CSS animations a theme runs inside the flying card included. Neon pulses its digits and tubes there: with only the rest of the page paused, 0 of 6 held poses of a neon Retrait card gave two equal shots in a row; with those paused too, 6 of 6 did, the same on a second pass. Rummy on the desktop board was byte-equal 32 of 32;
  - measure frame cost on production builds only (the dev build's main thread is one to two orders of magnitude slower, and its slow commits hide dropped frames), one build against another in interleaved runs paired by repeat: the machine drifts within a session (the headless frame period moved from 16.7 to 18.0ms, glass's idle GPU load from a third to all of it). Count dropped frames from the compositor's `PipelineReporter` events (gaps between `DrawFrame` events count jitter too), read raster on the threads that carry `RasterTask` (`ThreadPoolForegroundWorker` in Chrome 158) and record each run's frame period and idle GPU share. Glass's animated background saturates software compositing (`--disable-gpu`) whatever the build;
  - read the frame period of each run before counting frames: headless Chrome usually runs at 17.9ms, where a 300ms flight reads 2 frames under 15 % (as it did with a minimum of 200ms) and a 60 Hz screen shows 3. Launched with `--disable-gpu` it runs most themes at 16.6 to 16.9ms on a phone-sized board and reads like a 60 Hz screen — but not every theme, nor every run: on that board candy has run at 17.1 to 17.2ms and glass at up to 18.4ms, with a 95th percentile of up to 57ms and 117ms, and on the 1440x900 board candy and glass fall to 17 to 18ms and minecraft to 23ms. Count frames only from runs whose period is 60 Hz;
  - drop a flight that lost a frame, and look for it on the animation's clock, not only on the wall clock. A gap over 50ms between two `requestAnimationFrame` callbacks catches a stalled page, but the travel's `currentTime` can step by two frame periods (33ms) between callbacks less than 25ms apart, and that flight shows one frame fewer under 15 %. Drop a flight in which two consecutive samples of the travel's `currentTime` are more than 1.5 frame periods apart, counting take-off (0) and landing (its duration) as samples, so that a sampler that went quiet mid-flight is dropped too. On the recorded 60 Hz runs the 50ms rule alone kept flights under 600ms with one frame under 15 %, or none; with this rule every flight under 600ms that was kept showed two or three;
  - what a real flight paints at real speed can be read from the compositor's own frames (the DevTools screencast, every frame as a PNG) once something of a known colour is slipped behind the pieces when the card mounts. Nothing needs to be paused or slowed for that. Line its frames up with the flight by the animation's own `currentTime`, not by the screencast's timestamps, which lag by about one frame under `--disable-gpu` and two otherwise; and measure a width by half coverage (or at a device scale factor of 2): the whole extent of the pixels that differ from the backdrop takes in anti-aliased edges, and reads a face 6px wide on the 46px card as about 15 %.
- Theme-facing rules (tokens, which pieces a theme may restyle): `src/themes/README.md` §5.2.

## Local vs. Online Mode

| Mode   | Hook                     | Authority                                                              |
| ------ | ------------------------ | ---------------------------------------------------------------------- |
| Local  | `useLocalSkipBoGame.ts`  | client drives full loop                                                |
| Online | `useOnlineSkipBoGame.ts` | **host-authoritative**: the host seat runs the game; the server relays |

`useLocalSkipBoGame` is a thin re-export of `useSkipBoGame`. Keep it: it is a
test seam, not dead weight. `App.test.tsx` and `OnlineGameScreen.test.tsx`
`vi.mock` that module path to stub the local hook for one consumer without
stubbing `useSkipBoGame` for everything else in the file. Deleting the
re-export forces both mocks onto the shared module.

### Online (host-authoritative)

The server (the shared relay in [realtime-infra](https://github.com/klbsjpolp/realtime-infra))
is a **game-agnostic relay** — it never sees game
state. The **host** seat (seat 0) runs `@skipbo/skipbo-runtime` (`SkipboHost`),
applies every move (its own and relayed guest moves), and pushes a **redacted
`ClientGameView` per seat** plus the abstract turn / a reconnection snapshot /
the end-game signal. Guests send intents (`relay { kind: 'move' }`) and render
the views the host relays.

Both roles share **one** rendering path: `ingestView(view)` — the host generates
the view locally, a guest receives it over the wire. `useOnlineSkipBoGame` still
applies **optimistic updates** for `PLAY_CARD`/`DISCARD_CARD`, reconciled when the
next authoritative view arrives. The host echoes exactly one view per relayed
move; when several guest moves are in flight (select→play within one round-trip,
e.g. a drag), `ingestRelayedView` skips the earlier, stale echoes — rendering
them would revert the optimistic play and fake a deck→hand draw animation — and
renders only the final one. Lobby data comes from `presence` (there is no game
view during `WAITING`).

**Placeholder gotcha:** `useOnlineSkipBoGame` returns a seat-capacity placeholder
`gameState` (`createPlaceholderGameState` — 4 seats, no `displayName`, `isAI` by
index) until the first real `view` is ingested, while `roomStatus` may already be
`ACTIVE`/`FINISHED` via presence. Any consumer reading `gameState.players` (stats,
summaries) must gate on the returned `hasGameView` flag, not on `roomStatus` alone.

**Invite links and rematch:** `?join=<CODE>` opens `JoinInviteDialog` (helpers in
`src/online/inviteLink.ts`; distinct from the test-only `?fixture=`). « Revanche »
moves everyone into a new room the host announced before `endGame` (helpers in
`src/hooks/useOnlineSkipBoGame/rematch.ts`). See
[`docs/architecture/online-multiplayer.md`](../../docs/architecture/online-multiplayer.md).

### Testing multiplayer without the real backend

`tests/mock-relay/mockRelayServer.ts` is an in-process, protocol-v2-faithful fake
of the relay server (HTTP room create/join + WebSocket lobby/relay; it validates
inbound messages with `@klbsjpolp/realtime-core`'s zod schemas and never inspects
payloads). Deterministic on purpose: sequential room codes, and `startGame` keeps
seat order unless `shuffleSeats: true` — so tests know the host plays first.

- **Automated:** `tests/ui/online-multiplayer.spec.ts` starts the mock relay and
  drives two browser contexts (host + guest) through lobby → moves in both
  directions → redaction check → end of game.
  `pnpm --filter @skipbo/web exec playwright test tests/ui/online-multiplayer.spec.ts --project=chromium-desktop`
- **Manual:** `pnpm --filter @skipbo/web mock:relay` (port 8787, honours
  `MOCK_RELAY_PORT`), then `VITE_SKIPBO_API_URL=http://127.0.0.1:8787 pnpm dev`
  and open two tabs.

## Tables Of 3 Or 4 Seats

`LocalGameBoard` (1 to 3 opponents, AIs or humans) and `OnlineGameBoard` (2 to 4 players) keep the
heads-up `GameBoard` for two seats and switch to `MultiSeatBoard` beyond. Seat
order and names (`IA 1`, `IA 2`, `IA 3` locally; the view's names online) are
pure helpers in `src/game/seatLayout.ts`; status text that
speaks of "the AI" names the seat through `renderBoardMessage`.

- Small opponents: each remote seat is a `SeatSummary`: a `.player-area.seat-summary` with the
  ordinary pile components drawn at a CSS `zoom` (`--seat-card-zoom` on
  `.seat-summary-cards`, `styles/layout.css`). It keeps `.stock-pile`,
  `.hand-area` and `.discard-piles`, so the animation services route to it
  unchanged; they read the zoom (`getCardZoom`) for slot geometry and give the
  flight `startScale` / `endScale`. Keep the zoom one custom property.
- No text may sit under that `zoom`: iPad and iPhone browsers draw it at the
  wrong size and Chromium does not show it. Face-up cards and counts undo the
  zoom, and the cards are scaled by a transform instead (end of `layout.css`).
- The opponents' size (`small` / `large`, `state/opponentSize.ts`) defaults to
  `large` on screens where the whole table then fits without scrolling, per
  number of players. Those minimum heights are measured over every theme: check
  them again when the board gets taller. `OpponentSizeToggle`, under the board,
  overrides it per number of players on this device. Heads-up is always large.
  `large` draws each remote seat as a full `PlayerArea`, like the local one,
  one per row: named labels, cascading discard piles, no counts over them. The
  margin under a seat grows with its tallest pile (`--tallest-discard`), or the
  next seat would cover it.
- Draws are not portaled into a seat summary's hand (it is zoomed); see the
  `portalTarget` selector in `AnimatedCard`.
- On phones the local seat is sticky at the bottom.
- Fixtures: `ready-human-3p`, `ai-turn-4p`, `victory-ai-4p`; E2E:
  `tests/ui/multi-seat.spec.ts`.

## Pass And Play

A local game can seat human opponents (`humanOpponentCount` in
`state/localGameSettings.ts`; at most 3 opponents in all). `game/passAndPlay.ts`
owns what differs from a lone human's game:

- The machine keeps seat order and tracks `viewerSeatIndex`; `useSkipBoGame`
  returns the state **rotated** to that seat, so components still find the local
  player at index 0. Stats read `seatOrderedGameState` instead.
- `humanTurn.handoff` waits for the `REVEAL_HAND` event, then the turn draws. A
  lone human skips it.
- `handCover` (hook → board → `PlayerArea` → `HandSection`) turns the hand face
  down, makes the area inert and shows « Révéler ma main ».
- The transition is presentation only (`services/handoffAnimationService.ts`), in
  three steps: the hand turns over during the discard (`useHandTurnDown`; the
  discard's gate lasts at least that long), the areas fly to their new places
  once the board is rotated (`useBoardTurn`, in `LocalGameBoard`), and only then
  is `onReveal` offered. Reduced motion skips the turn-over and fades the areas.
- E2E: `tests/ui/pass-and-play.spec.ts`.

## Pile Presses

`resolvePileIntent` (`src/game/pileIntents.ts`) is the **single** statement of what
pressing a pile does, whatever pressed it. Click, Enter/Space on a focused pile and
the keyboard shortcut layer all translate their own event into a `PilePressTarget`,
call it, and perform the returned `BoardIntent` via `applyBoardIntent`. Three rules
live there and nowhere else:

1. A discard pile is a **discard target** while a hand card is selected, and a
   **card source** otherwise.
2. Pressing the source that is already selected deselects it.
3. An empty slot is inert **as a source** (an empty pile is still a valid discard
   target).

It never returns a play — that is what keeps the "selection first, then play or
discard" invariant true for every input method. The drag path shares rule 1 through
`canDiscardFromSource`.

Do not re-derive any of this in a component. These rules used to be restated per
input method, and the copies drifted.

## Drag And Drop (pointer + touch)

`useDraggableCard` binds `onPointerDown` on every draggable card; `DragProvider`
holds the live session and `DragGhost` renders the floating card. Drops are
resolved by `src/game/dragTargeting.ts` and edge scrolling by
`src/game/dragAutoScroll.ts` — both pure enough to unit test, which is where new
behavior belongs.

A drag never commits a move by itself: crossing the threshold calls `selectCard`,
and the release calls `playCard` / `discardCard`. That is deliberate — a drag
released in mid-air leaves the card selected, so the move finishes with one tap.
It is also what keeps drag inside the "selection first, then play or discard"
invariant.

**Touch is not a small mouse.** These four exist only because of it, and each one
fixed a real iPad failure — do not "simplify" them away:

1. **The gesture is taken from the page.** `touch-action: none` on
   `[data-drag-source]` is advisory on iOS: Safari re-decides a few frames in and
   can hand the gesture back to the scroller, killing the drag with a
   `pointercancel`. The hook therefore also cancels `touchmove` (non-passive) for
   the whole gesture, from the first move, before the threshold is crossed —
   once WebKit has begun a scroll, the moves stop being cancelable.
2. **The page must not be scrollable when the board fits.** The safe-area padding
   sits on `#root`, _outside_ `main`, so a `min-h-svh` on `main` makes every iOS
   document taller than its viewport. Height comes from the `#main` rule in
   `styles/layout.css`, which subtracts the insets; `overscroll-behavior: none`
   kills the rubber band. Putting a `min-h-*` utility back on `main` reintroduces
   the stray scroll a drag turns into.
3. **A near-miss still lands**, within `TOUCH_DROP_TOLERANCE_PX` of the pile,
   because a fingertip is a contact patch and the piles sit further apart than
   the tolerance. Drop resolution is rect-based rather than `elementFromPoint` —
   the piles never overlap, so paint order buys nothing and rects are what allow
   a tolerance at all.

   **The card rides directly under the pointer, with no offset.** Floating it
   above the fingertip so the hand doesn't cover it was tried and reverted: the
   card then shows somewhere other than where it will land, and players aim at
   the card they see, so they start targeting below the pile. If you reintroduce
   a lift to make the card visible, the drop point has to move with it.

4. **Holding a card at a viewport edge scrolls the board** (`dragAutoScroll`).
   Since (1) means the page cannot be panned by hand mid-drag, this is the only
   way to reach a pile that is off-screen when the board doesn't fit.

Only one card is in the air at a time — a module-level pointer-id guard in
`useDraggableCard`. iPadOS delivers a `pointerdown` for a second finger, and two
concurrent drags fight over the same `selectedCard`.

## Keyboard Layer (desktop)

`BoardKeyboardProvider` (`src/contexts/BoardKeyboardContext.tsx`) mounts a global
keydown listener over a board. The bindings are **positional** — the digit row
drives the construction piles, the top letter row the local seat's own zone,
mirroring the on-screen layout:

```
        2   3   4   5           construction piles 1-4
    q   w e r t y   u i o p     talon | main 1-5 | défausses 1-4
```

- All mapping and legality lives in the pure `resolveKeyboardIntent`
  (`src/game/keyboardActions.ts`); the provider is a thin listener. Add bindings
  there, not in the hook.
- **What a pile press means is not decided there.** `resolveKeyboardIntent` maps a
  key onto a pile and defers to `resolvePileIntent` — see [Pile Presses](#pile-presses)
  below. Its only departure is turning a returned `discard` into `armDiscard`.
- Bind on `event.code`, never `event.key` — the layout is positional, and `code`
  preserves the finger pattern on AZERTY. `?` is the one exception (no stable
  code across layouts). Badge labels come from `navigator.keyboard.getLayoutMap()`
  where it exists, so an AZERTY player is shown their own legends.
- Build plays commit immediately; **discards arm and wait for Space**, since they
  are irreversible and end the turn.
- Mounted **per screen** (`LocalGameScreen`, `OnlineGameScreen`), never inside the
  board: `GameBoard` is also rendered by `OnlineGameBoard` and as an inert lobby
  placeholder with stub callbacks. Online it is gated on `hasGameView`, not
  `roomStatus` (see the placeholder gotcha above).
- It needs a `CardAnimationProvider` above it (it reads the animation queue to
  know when the board has settled). Fixtures mount no provider at all.
- `h` asks for an « Indice » (local games only): `resolveKeyboardIntent` returns
  `{ kind: 'hint' }` and the provider calls its optional `requestHint` prop.
  Online screens don't pass one, so `h` does nothing there and the cheat sheet
  leaves it out.

### Hint badges

`.key-hint-badge` is **always mounted and transparent**, absolutely positioned so
it takes no layout — that is what keeps the committed visual baselines valid.
Visibility is a `body[data-key-hints]` attribute, the same trick `DragProvider`
uses for drop targets. Two reveals: one unprompted per session (sessionStorage,
`pointer: fine` only, on the first settled local turn), and an on-demand one from
any key press or a held Alt.

**Trap:** pile containers are targeted by structural CSS (`:only-child`,
`:nth-last-child(… of …)`). Adding any child to `.discard-pile-stack` or
`.build-pile` can silently retarget those rules — the badges broke Metro's
discard collapse until the selectors were scoped to `.card` explicitly. Run
`test:visual` after touching pile children.

## Move Hint (« Indice »)

Local games only. `useMoveHint` (`src/hooks/useMoveHint.ts`) asks `suggestMove`
(`src/ai/suggestMove.ts`, the `hard` profile evaluated for the human seat) and
**selects** the suggested card through the ordinary `selectCard` path — it never
plays or discards, so "selection first, then play or discard" holds. The
destination is named on `body[data-move-hint="build-N" | "discard-N"]` and lit by
CSS in `styles/drag.css`, the `data-drag-active` trick again: no pile prop, no
child added to a pile container. Whether the hint still shows is **derived**
(`isMoveHintCurrent` in `src/game/moveHint.ts`): it holds only while the hinted
card is still selected on the same board, so any move, another selection or the
turn passing clears it on that render. The button (`HintButton`) sits in the
toolbar's `statusStrip` slot of `LocalGameScreen`; `h` is its shortcut.
The lit pile is only visual, so the hint also carries a sentence
(`describeMoveSuggestion`) that `HintButton` puts in an always-mounted
`sr-only` `role="status"` region.

## Screen-Reader Announcements

A live region is announced only if it was in the DOM before its text changed:
mount it for the whole screen and change its content, never mount it with its
text. The status line (`GameStatusMessage`) is itself `aria-live="polite"`; the
hint and the rematch lobby (`describeRematchProgress`) each keep an `sr-only`
`role="status"` element, absolutely positioned so it takes no flex gap and
leaves the visual baselines alone.

## AI

Entry point: `src/ai/computeBestMove.ts`  
Strategy: short lookahead via `lookAheadStrategy.ts` — intentionally no minimax (browser responsiveness).  
**Read `src/ai/README.md` before changing AI logic.**

When AI logic changes: update `src/ai/__tests__` and `src/ai/README.md`.

## UI Fixtures

`src/testing/uiFixtures.ts` exports named game-state snapshots. Load one via query param:

```
http://localhost:5173/?fixture=<name>
```

This bypasses the game loop entirely — useful for isolated layout/visual work without playing to a specific state.

Cards render as `<div class="card normal-card" data-value="N">` for N=1–12 and `<div class="card skip-bo skipbo-text">` for Skip-Bo. Use `.card.normal-card[data-value="N"]` selectors for per-value theme styling (see `metro.css`, `rainbow.css`).

## Theme Styling

Full guide: [`src/themes/README.md`](src/themes/README.md). It covers the file map (`src/styles/*.css` + `src/themes/*.css`), Tailwind 4 conventions, the token catalog, and the theme template.

Two rules that get violated most often — keep them in your head:

1. **Use `background-image:` — never the `background:` shorthand on body or anywhere that needs a stable `background-color`.** The shorthand resets `background-color` to transparent; iOS Safari samples that color for the status bar tint.
2. **Multi-layer gradients must be comma-separated**, and `background-size` / `background-repeat` lists must have the same number of entries as the layers (CSS silently cycles shorter lists).

Themes also have a **readability contract** — filled card values and the turn-state prompt must meet ≥ 3:1 contrast, the selected card must visibly differ from unselected ones, and the Skip-Bo wildcard must keep its accessible name. Enforced by [`tests/ui/readability.spec.ts`](tests/ui/readability.spec.ts); see [`src/themes/README.md`](src/themes/README.md#11-readability-contract) §11 for the full rules. `.card.empty-card` (the `Vide` placeholder) is intentionally exempt — it should recede.

Theme registry (order, label, `NEW`/`UPDATED` badge) is the `themes` array in [`packages/game-core/src/types/index.ts`](../../packages/game-core/src/types/index.ts); the default theme is `defaultTheme` in [`src/Root.tsx`](src/Root.tsx). Keep the `ThemeStatus` type on the array — removing the last `UPDATED`/`NEW` use narrows the inferred union and breaks `ThemeSwitcher`'s `=== 'UPDATED'` comparison (TS2367).

## Debug Buttons

`DebugStrip` renders in `DEV` mode only, in both local and online game screens:

- **Fill build pile** — fills build pile 0 to one card before completion
- **Drain deck** — leaves one card in the Pioche and moves the rest to the Retrait, so the next refill of two cards or more plays the Remélange animation
- **Win** — ends the game immediately for the current player

## Tests

```bash
# All web unit tests
pnpm --filter @skipbo/web test

# Single file
pnpm --filter @skipbo/web test -- src/path/to/test.test.ts

# E2E (run after any visible board behavior change)
pnpm --filter @skipbo/web test:e2e
pnpm --filter @skipbo/web test:e2e -- --grep "test name"

# Visual contract (run when fixture-visible layout changes)
# Always run BOTH projects — CI fails if mobile baselines drift.
pnpm --filter @skipbo/web test:visual

# Update visual baselines (covers chromium-desktop + chromium-mobile,
# uses --update-snapshots=all because Playwright ≥1.59 defaults the
# bare flag to "missing" and silently skips existing baselines).
pnpm test:visual:update
```

- Visual assertions go through `expectScreenshotIfBaselineExists` (not `toHaveScreenshot` directly), which
  **silently skips** when no baseline is committed — a new visual test passes vacuously until you run `test:visual:update`.
- `playwright test --list` gives the real count (186 instances vs 56 `test()` calls); specs loop over themes × 2 projects.
- Baselines are **Linux-only** (`*-linux.png`); on macOS screenshot assertions are skipped (`ignoreSnapshots`). From a Mac use `pnpm test:visual:docker` / `pnpm test:visual:update:docker`, or without Docker `gh workflow run update-visual-baselines.yml --ref <branch>`. Details: [`src/themes/README.md` §8](src/themes/README.md#8-visual-regression-workflow).
- Editing the `themes` array (order / label / `NEW`/`UPDATED` badge) or the default theme also changes `layout-and-accessibility.spec.ts`'s `theme-switcher-open` snapshot — regenerate it too, not just `theme-contract`/`readability`.

Unit tests: `src/**/__tests__/`  
E2E + visual: `tests/ui/`

## Coverage

`codecov/patch` is a **required** check — new/changed lines need test coverage.
Component-inline expressions are awkward to render-test; extract non-trivial logic
into an exported pure helper (e.g. `shouldRecordOnlineStats`) and unit-test that.
