# Card Animation Main-Thread Cost

## Document Contract

- Purpose: record what card flights cost the renderer's main thread during a Remélange, as measured
  when a card turning over in flight became a slab, and the leads for bringing that cost down in a
  change of its own.
- Audience: contributors and agents working on `CardAnimationContext`, `CardAnimationLayer` or
  `AnimatedCard`, or measuring the board's frame cost.
- Source of truth: none. This is a **non-normative** backlog note per [README.md](README.md).
  Current behavior lives in
  [CardAnimationContext.tsx](../../apps/web/src/contexts/CardAnimationContext.tsx),
  [CardAnimationLayer.tsx](../../apps/web/src/components/CardAnimationLayer.tsx) and
  [AnimatedCard.tsx](../../apps/web/src/components/AnimatedCard.tsx), and in the notes on the flying
  card in [apps/web/CLAUDE.md](../../apps/web/CLAUDE.md); where they disagree with this file, they
  win.
- When to update: when a lead below lands or is dropped, or when new measurements replace these.
- Measured at: the card-thickness branch (`feat/card-thickness`), at its frame-cost hygiene commit
  (`perf(web): ask the compositor for nothing more for a flying card`), against main at `dd29544`,
  on 2026-12-08.

## What Was Measured

The card-thickness branch flies a card turning over as a slab (two faces, edge layers, a shadow), and
a Remélange turns every Retrait card over. Its flights were measured against main's flat ones:

- production builds of both, each patched (never committed) to show the debug strip, which only the
  dev build renders, for its Drain deck button;
- one seeded game and a Remélange of 91 cards, on glass and rummy, on the desktop board (1440x900)
  and the phone (390x844);
- headless Chrome 158 on a Windows machine with an Intel iGPU, with GPU compositing and with software
  compositing (`--disable-gpu`), at full speed and at four times CPU throttling, set right after the
  click that pours the Retrait;
- the two builds run in turn and paired by repeat: 5 pairs per board and theme at full speed, 3 at
  four times throttling. Busy times and dropped frames come from traced runs.

The frame-cost report gives a change as the median, over a mode's pairs, of each pair's difference
over the mean of its two runs. That reads lower than a share of main's own figure, so both are given.

- **Renderer main thread:** busier than main's in all 64 pairs of the four modes: +32 to +39 % per
  mode by the report's measure, 38 to 49 % more than main's at the median pair, 27 to 87 % per pair.
- **At four times CPU throttling:** 1.5 to 12 times main's dropped frames at the median of each board
  and theme (4 to 12 times with the GPU, 1.5 to 6.2 times in software; more than main in 24 of 24
  pairs), and a Remélange two-fifths to a half longer in traced runs, about a quarter longer
  untraced. From the first Retrait card's mount to the last one's removal it is +34 % with the GPU
  and +39 % in software by the report's measure (41 and 49 % more than main's at the median pair,
  12 of 12 pairs each), in traced runs. Untraced, with the GPU, from the first take-off to the last
  landing, it is 24 % longer than main's at the median pair (12 of 12), and the median Retrait card
  waits 2.5 to 3.9 times as long as main's to be removed once it has landed.
- **At full speed, close to main:** the Remélange lasts as long (within 3 % at the median of each
  board and theme). With the GPU, glass drops a little more than main (desktop 46 → 53 frames, phone
  22 → 36 at the median, 4 of 5 pairs each) and rummy fewer (desktop 6 → 0, 5 of 5 pairs; none on the
  phone on either build), and the display compositor is less busy than main's in 20 of 20 pairs. In
  software the slabs drop fewer frames than main in 12 of the 15 pairs that differ.

Not measured: real devices, other browsers and GPUs, other themes, the tablet board, and a CPU profile
of a production build.

## Where The Time Goes

The mechanism is main's own; a slab makes each step dearer. This reading comes from the code and from
a trace and CPU profile of dev builds taken earlier on the branch, where React rendering
`AnimatedCard` on every start and landing was most of the slabs' extra main-thread time.

- **Every start and every removal re-renders every card in flight.** `startAnimation` and
  `removeAnimation` change `activeAnimations` inside a `flushSync`: one synchronous render per change.
  Every `AnimatedCard` reads the context through `useCardAnimation`, whose value is a new object on
  each change, so each change re-renders every card in flight, and the board's other readers of the
  context with them (the centre piles, the hands, the discard and stock piles, the keyboard
  provider). The game screen is one of those readers: `useSkipBoGame` and `useOnlineSkipBoGame` read
  the context for `driver` alone, so `LocalGameScreen` (in `App.tsx`) and `OnlineGameScreen`
  re-render the whole board on every change, on main too. A Remélange of 91 cards is 91 starts and
  91 removals, with about 40 cards in the air at once on the desktop board.
- **Every departure is a timer and a mount.** A card waits out its `initialDelay` on a `setTimeout` of
  its own; its state change then mounts the card, whose layout effect starts the flight and calls
  `markAnimationStarted`: one more change to the context, so one more render of every card in flight
  before the frame is painted. Under load the timers fire late and together: untraced, at four times
  throttling, the most Retrait cards to leave on one frame was 12 to 19 per run, against 7 to 10 on
  main.
- **A slab is a much larger subtree than a flat card.** A card that turns over renders a shadow, an
  edge window with six edge slots (`MAX_SLAB_EDGE_LAYERS`) and two faces, each with a `Card`, where
  main's flat card renders one `Card`. Every one of the renders above reconciles all of it but the
  `Card`s, which are memoised.

## Leads

None is measured on a production build: each needs code changes. Measure each one as below, against
main and against the code before it.

1. **Let a start or a landing re-render only the card it concerns.** `AnimatedCard` reads the whole
   context (it needs the list of flights only to know whether the Pioche is still busy), so a memo on
   it alone changes nothing: split the context so that a card in flight, the layer and the board each
   subscribe only to what they read (the actions apart from the list of flights), or memoise the slab
   subtree inside `AnimatedCard` so that a render of the card stops there. A split context must let
   the game hooks read `driver` without subscribing to the flights. Find out what each
   `flushSync` protects before removing it, and keep the shuffle starting in the commit that removes
   the last Retrait card (`TimedMarker`).
2. **Schedule departures with WAAPI delays,** not a timer and a mount per card: render each card's
   pieces up front, hidden until it leaves, and give its delay to its travel and, through
   `animatePiece`, to every piece of its flip, so that the browser starts them on time whatever the
   main thread is doing. Weigh it against mounting every card of a Remélange in one commit. The board
   still has to learn of each departure: it shows the Retrait as the cards that have not left yet
   (`hasStarted` in [centerPiles.ts](../../apps/web/src/game/centerPiles.ts)). The cards dealt from
   the reshuffled Pioche wait for the shuffle, not for a time known in advance, so they keep a state
   change.
3. **Keep `markAnimationStarted` out of the commit that mounts.** `AnimatedCard` calls it from the
   layout effect that starts the flight, so every departure renders every card in flight a second
   time before the frame is painted. The board needs the mark, but not in that commit: batch the marks
   once per frame, for instance. `TimedMarker`'s own mark stays where it is: the shuffle must show in
   the commit that removes the last Retrait card.
4. **Render only the edge slots the thickness uses.** `AnimatedCard` renders all six slots and takes
   the unused ones out of the layout with `display: none`; a theme uses 2 to 4. On a dev build earlier
   on the branch, rendering only the slots in use took a turning card from 20 DOM nodes to 16 or 17;
   it is not measured on a production build. The thickness is read from the computed
   `--card-thickness` in the effect that starts the flight, so the number of slots has to be known
   before the render (from the theme, for instance) or cost one more render.

## How To Measure

- Production builds only, patched to show the debug strip. The dev build's main thread is one to two
  orders of magnitude slower, and much of its work is React's development work.
- Provoke the Remélange as the measuring notes in [apps/web/CLAUDE.md](../../apps/web/CLAUDE.md) say
  (Drain deck, Fill hand Skip-Bo, five wild cards on a build pile), in one seeded game, and set any CPU
  throttling right after the click that pours the Retrait.
- Run the builds in turn in one session, paired by repeat, rotating which goes first, and compare only
  within pairs. In the session above the machine got about 1.5 times faster partway through, and
  absolute dropped-frame counts moved 3 to 20 times; only the paired comparisons held. Serve one build
  twice and pair it with itself to see the noise.
- Count as those notes say: dropped frames from the compositor's `PipelineReporter` events, raster on
  the threads that carry `RasterTask`, the frame period of each run, and cards in flight with a sweep
  over each travel's own interval. Take busy time per thread from the trace's top-level tasks, and
  timings (the Remélange's length, how long a landed card waits to be removed, when the shuffle starts)
  from runs without a trace, which adds work to the main thread.
- Report at least the renderer main thread's busy time, dropped frames and the Remélange's length, at
  full speed and at four times throttling, with the GPU and in software, on glass and rummy, on the
  desktop board and the phone.
