import { expect, test, type Page } from '@playwright/test';

import type { Theme } from '@skipbo/game-core';
import { LG_BREAKPOINT_PX, expectedCardThickness } from './helpers.ts';

/**
 * Geometry of a card that turns over in flight, measured on real flights of a
 * real local game.
 *
 * A flipping card is a slab: at flip angle θ its silhouette is
 * `W·|cos θ| + t·|sin θ|`, so it narrows to its thickness and is never
 * nothing. The maths is unit-tested (`src/utils/__tests__/cardFlip.test.ts`);
 * this spec checks what only a browser can — that the pieces the component
 * mounts, the tokens of the theme and the animations it starts add up to that
 * silhouette on screen. A flight is frozen the instant it mounts, stepped
 * through its flip by setting `currentTime`, and measured from bounding
 * boxes. When the flip happens inside the flight is checked first, on the
 * timing the browser holds for each piece (see `expectFlipTimedByTheRule`).
 *
 * Boxes say where the slab is, not that it can be seen: a transparent or
 * hidden edge layer has exactly the same box. So the spec also checks that no
 * piece is hidden or faded, and — across the stretch where the card is slow
 * and narrow, which is what a viewer sees of the flip — measures what is
 * actually painted (see `paintedSlabWidths`). That check compares two
 * screenshots of the same pose with each other; there are no baselines.
 *
 * Deliberately NOT through `gotoApp`: that helper injects
 * `stable-screenshot.css`, which sets `.animated-card { display: none }`, and
 * a hidden card has no boxes to measure. It also asks for reduced motion,
 * under which a Remélange flies no card at all.
 *
 * Three flights are measured, and they exercise different layouts:
 * - the AI's discard, a card leaving its hand in the fixed animation layer;
 * - the human's start-of-turn draw, portaled into the fanned hand — where the
 *   flying `.card` is `position: absolute`, and while the card is tilted;
 * - in a test of its own, a Retrait card poured back into the Pioche by a
 *   Remélange: the one flight that turns face down, leaving at the tilt it
 *   lay at in the Retrait, among dozens of others in the air.
 *
 * The first two also differ in length, which decides how long the flip
 * lasts: between them, on either board, they are a flight short enough for
 * the minimum flip and one long enough for a flip of 40 % (see
 * `BOTH_SIDES_OF_THE_RULE`). The Retrait card is short on the phone and long
 * on the desktop board (see `REMELANGE_FLIGHT`).
 *
 * Every flight is checked to turn its own way. The AI's discard and the
 * human's draw turn face up: the side of the slab shows on the left of the
 * face they leave with, then on the right of the face they land on. The
 * Retrait card turns face down the other way, as a draw played backwards: the
 * side shows on the right of its front, then on the left of its back.
 *
 * A card the AI plays from its hand is not measured here: that it is timed
 * like the others is left to the unit tests (`AnimatedCard.test.tsx` times
 * every kind of flight that turns over, on every duration a flight can have).
 */

/**
 * Themes that between them cover the default slab (rummy), a thicker one
 * (memphis), a thinner one without a flight shadow (metro), the one theme whose
 * faces are see-through (glass) and the one that paints its own edge layers
 * (origami, whose cards have a cut corner). The thickness each of them must
 * have is restated in `expectedCardThickness`.
 */
const THEMES: Theme[] = ['theme-rummy', 'theme-memphis', 'theme-metro', 'theme-glass', 'theme-origami'];

/**
 * Themes that clip the window the edge layers are drawn through. Behind a
 * translucent face the layers would show, so there the window has to follow
 * the visible face and keep them beside it.
 */
const THEMES_CLIPPING_THE_EDGE_WINDOW: Theme[] = ['theme-glass'];

/** How far the edge window may reach under the visible face: its 1px overlap plus rounding. */
const MAX_EDGE_UNDER_FACE = 1.5;

/**
 * Instants inside the flip (0 = it starts, 1 = it ends) — fractions of the
 * flip, not of the flight: a short flight's flip takes a larger share of it
 * (see `flipWindowOf`), and the pose depends on the former. They include
 * the two quarter points, next to the surges, where the pose depends most on
 * the tempo; 0.22 and 0.78, under the surges, where straight lines between
 * the app's keyframes stray furthest from the curve; the stretch either side
 * of the middle where the card is slow and narrow; the two instants that
 * bracket edge-on; and edge-on itself.
 */
const FLIP_INSTANTS = [
  0, 0.15, 0.22, 0.25, 0.3, 0.4, 0.45, 0.48, 0.495, 0.4999, 0.5, 0.5001, 0.505, 0.52, 0.55, 0.6, 0.7, 0.75, 0.78, 0.85,
  1,
];

/**
 * Edge-on itself is not a corner case. The browser dates a flight on a frame,
 * and the two durations a flight is clamped to put a frame exactly there
 * (half of 300ms is 9 frames at 60 Hz, half of 800ms is 24). Which face that
 * frame shows is decided by rounding — both keyframes at 0.5 are right — so
 * at this instant the spec asks for one face, whichever, on a whole slab.
 */
const EDGE_ON = 0.5;

/**
 * Instants at which the spec measures what is painted, not only where boxes
 * are: the two that bracket edge-on, when the side of the card is all there
 * is to see, and one further out on each side, in the stretch where the card
 * is slow and narrow (a face a few pixels wide beside its edge). At 60 Hz a
 * viewer sees that stretch for two to four frames — three on a flight of
 * exactly 300ms, three or four on the longest; the bracketing instants alone
 * would say nothing about the slab while a face is still beside it.
 */
const PAINTED_INSTANTS = [0.45, 0.4999, 0.5001, 0.55];

/** Which side of the card shows: its back, or its front with the value. */
type Side = 'back' | 'front';

/**
 * The side a flight leaves with and the side it lands on, and on which side of
 * the face it leaves with the side of the slab shows (it shows on the other
 * side of the face it lands on).
 */
interface Turn {
  leavesAs: Side;
  landsAs: Side;
  sideShowsFirstOn: 'left' | 'right';
}
/** The AI's discard and the human's draw: the left edge comes toward the viewer. */
const TURNS_FACE_UP: Turn = { leavesAs: 'back', landsAs: 'front', sideShowsFirstOn: 'left' };
/**
 * A Retrait card poured back into the Pioche: the time-reverse of a draw, the
 * right edge coming toward the viewer. Flying left to the Pioche (desktop
 * board) it rolls with its travel; on the phone it flies straight up.
 */
const TURNS_FACE_DOWN: Turn = { leavesAs: 'front', landsAs: 'back', sideShowsFirstOn: 'right' };

/** Where the side of the slab shows while the face a flight lands on shows. */
const sideShowsThenOn = (turn: Turn) => (turn.sideShowsFirstOn === 'left' ? 'right' : 'left');

/** The side a flight shows at an instant of its flip (either at edge-on itself). */
const sideAt = (turn: Turn, instant: number): Side => (instant < EDGE_ON ? turn.leavesAs : turn.landsAs);

/**
 * A see-through front (glass) is unpainted by design, so the two-backdrop
 * measure only means something while the opaque back is the visible face, or
 * when the card is so nearly edge-on that there is no face to speak of: the
 * instant further out on the front's side is left out.
 */
const paintedInstantsOf = (seeThroughFront: boolean, turn: Turn) =>
  PAINTED_INSTANTS.filter(
    (instant) => !seeThroughFront || Math.abs(instant - EDGE_ON) < 0.01 || sideAt(turn, instant) === 'back',
  );

/**
 * How many CSS px of the slab's width may go unpainted. A solid slab that
 * flies tilted measures within 0.2px of its width, usually a little over: the
 * card's own shadow and anti-aliased edges add a little, a see-through face
 * (glass) takes a little away.
 *
 * A card that flies perfectly upright is another matter — the AI's middle
 * card does, when it drops onto the pile below it. The browser then draws the
 * sides of the slab on whole pixels, each up to half a pixel from where it
 * should be: a 2.8px slab astride the grid is painted 2px wide (measured:
 * 2.00px on origami, 2.49px on rummy, at the same place). It is solid and it
 * is as wide as the card is thick, which is all the owner asks. So the bound
 * is in pixels, not a share: one pixel of rounding and a quarter of slack.
 *
 * A slab whose edge layers are transparent, hidden or faded is the face
 * alone: 2px short edge-on on the thinnest slab, more everywhere else.
 */
const MAX_UNPAINTED_PX = 1.25;

/**
 * When the flip happens inside a flight — the owner's rule, restated here like
 * the tempo below and for the same reason. The flip lasts 40 % of the flight
 * but never less than 240ms (nor more than the flight), and it is centred on
 * the flight, so the face changes exactly half-way. The minimum is what keeps
 * a short flight's card narrow for more than one frame: at 60 Hz a 300ms
 * flight shows it under 15 % of its width for three frames instead of one.
 */
const FLIP_SHARE_OF_FLIGHT = 0.4;
const SHORTEST_FLIP_MS = 240;
const flipWindowOf = (flightMs: number) => {
  const lasts = Math.min(flightMs, Math.max(FLIP_SHARE_OF_FLIGHT * flightMs, SHORTEST_FLIP_MS));
  return { startsAt: (flightMs - lasts) / 2, lasts };
};

/** Flights shorter than this have their flip stretched to the minimum: 240ms / 0.4. */
const FLIP_STRETCHED_BELOW_MS = 600;

/** The two sides of the rule: a flip stretched to the minimum, or 40 % of the flight. */
type FlipLength = 'stretched' | 'proportional';

/**
 * That restatement checked by hand, so that it cannot be wrong the same way
 * as the app:
 * - 300ms: 0.4·300 = 120, under 240 → 240ms, from (300 - 240) / 2 = 30ms;
 * - 400ms: 0.4·400 = 160, under 240 → 240ms, from (400 - 240) / 2 = 80ms;
 * - 500ms: 0.4·500 = 200, still under 240 → 240ms, from (500 - 240) / 2 = 130ms;
 * - 600ms: 0.4·600 = 240, where the two rules meet → from (600 - 240) / 2 = 180ms;
 * - 800ms: 0.4·800 = 320 → from (800 - 320) / 2 = 240ms.
 */
const expectRestatedTiming = () => {
  expect(flipWindowOf(300)).toEqual({ startsAt: 30, lasts: 240 });
  expect(flipWindowOf(400)).toEqual({ startsAt: 80, lasts: 240 });
  expect(flipWindowOf(500)).toEqual({ startsAt: 130, lasts: 240 });
  expect(flipWindowOf(600)).toEqual({ startsAt: 180, lasts: 240 });
  expect(flipWindowOf(800)).toEqual({ startsAt: 240, lasts: 320 });
};

/**
 * The owner-decided tempo, restated here — not imported from
 * `src/utils/cardFlip.ts` — so the test does not grade the app against
 * itself. Two surges, one per half of the flip, and a slowdown while the card
 * is edge-on: there it turns at `MID_SPEED` times its mean speed, so that
 * its thickness is seen. It slows; it never stops.
 */
const MID_SPEED = 0.5;
const flipAngleAt = (progress: number) => {
  const wholeFlip = (MID_SPEED / 2) * (Math.sin(2 * Math.PI * progress) / (2 * Math.PI));
  const eachHalf = (1 - MID_SPEED / 2) * (Math.sin(4 * Math.PI * progress) / (4 * Math.PI));
  return 180 * (progress - wholeFlip - eachHalf);
};

/**
 * The restatement checked by hand, so that it cannot be wrong the same way as
 * the app. At a quarter of the flip: 180·(0.25 - 0.25/(2π)) = 37.84°; at an
 * eighth: 180·(0.125 - 0.25·0.7071/(2π) - 0.75/(4π)) = 6.69°.
 */
const expectRestatedTempo = () => {
  expect(flipAngleAt(0.125)).toBeCloseTo(6.693, 2);
  expect(flipAngleAt(0.25)).toBeCloseTo(37.838, 2);
  expect(flipAngleAt(0.5)).toBeCloseTo(90, 9);
  expect(flipAngleAt(0.75)).toBeCloseTo(180 - 37.838, 2);
};

/** A face never turns closer to edge-on than this (restated, like the curve). */
const MAX_EDGE_ON_DEG = 89;

const expectedSilhouette = (cardWidth: number, thickness: number, progress: number) => {
  const theta = flipAngleAt(progress);
  const fromFlat = Math.min(theta <= 90 ? theta : 180 - theta, MAX_EDGE_ON_DEG);
  const phi = (fromFlat * Math.PI) / 180;
  return cardWidth * Math.cos(phi) + thickness * Math.sin(phi);
};

/**
 * The flights the spec measures, by where they fly:
 * - `layer`: the AI's discard, in the fixed animation layer;
 * - `hand`: the human's draw, portaled into the fanned hand;
 * - `retrait`: a Retrait card poured back into the Pioche, in the layer too.
 */
type Where = 'layer' | 'hand' | 'retrait';

/** The card each flight carries, by the class its kind of flight gives it. */
const FLYING_CARD: Record<Where, string> = {
  layer: '.card.animation-discard',
  hand: '.card.animation-draw',
  retrait: '.card.animation-reshuffle',
};

const humanArea = (page: Page) => page.getByTestId('local-player-area');

const gotoLocalGame = async (page: Page, theme: Theme) => {
  await page.addInitScript((activeTheme) => {
    window.localStorage.setItem('theme', activeTheme);
  }, theme);
  await page.goto('/');
  // The dev server compiles the app on a first load, which on a busy machine
  // takes longer than an assertion's default 5s.
  await expect(page.getByTestId('app-main')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('html')).toHaveClass(new RegExp(`(^|\\s)${theme}(\\s|$)`));
  await expect(humanArea(page)).toHaveAttribute('data-player-state', 'active');
  await page.waitForFunction(() => document.querySelectorAll('.animated-card').length === 0);
};

/** What the trap leaves in the page for the other helpers. */
interface FlipTrapScope {
  __flipFrozen?: Promise<void>;
  /** The frozen flight's own animations. Replaced when the next flight is frozen. */
  __flipFlight?: Animation[];
  /** Theme animations paused for the length of a pixel measurement. */
  __flipAmbient?: Animation[];
}

/**
 * Freezes the next flipping flight of the wanted kind — the AI's discard in
 * the layer, the human's draw in the hand — before it is ever painted in
 * motion, and tags it `data-flip-frozen`. Must be armed before the move that
 * causes the flight. Resolves in the page as `window.__flipFrozen`.
 *
 * The kind matters: how long a flight lasts depends on how far the card goes,
 * and the spec counts on these two for a short flight and a long one (see
 * `BOTH_SIDES_OF_THE_RULE`). A card the AI *plays* from its hand flips in the
 * layer too, over another distance; it is left alone. With `only`, so is a
 * flight whose flip is not of that length: it flies on, and the trap stays
 * armed for the next one. With `nth`, the trap lets the first flights of the
 * kind go and takes the nth to leave: a Remélange flies a whole Retrait.
 *
 * The flight's animations are kept in `window.__flipFlight`. They cannot be
 * looked up again later: `getAnimations()` forgets an edge layer's animation
 * (no fill) once it has been stepped to the end of the flip window, and the
 * layer would then be left out of every pose set afterwards.
 */
const armFlipTrap = (page: Page, where: Where, { only, nth = 1 }: { only?: FlipLength; nth?: number } = {}) =>
  page.evaluate(
    ({ target, card, only, nth, stretchedBelowMs }) => {
      const scope = window as unknown as FlipTrapScope;
      scope.__flipFrozen = new Promise<void>((resolve) => {
        // Flights the trap would take, in the order they left (a Remélange
        // mounts its cards in the order they leave).
        const seen = new Set<Element>();
        const freeze = () => {
          for (const root of document.querySelectorAll('.animated-card')) {
            // Taken in turn already: it was not the one, and never will be.
            if (seen.has(root)) continue;
            if (root.querySelectorAll('.animated-card-face').length !== 2) continue;
            if (Boolean(root.closest('.hand-area')) !== (target === 'hand')) continue;
            if (!root.querySelector(card)) continue;
            // The flight's own animations; themes also run CSS animations on the faces.
            const flight = root
              .getAnimations({ subtree: true })
              .filter((animation) => !(animation instanceof CSSAnimation) && !(animation instanceof CSSTransition));
            if (flight.length === 0) continue;
            const travel = flight.find((animation) => (animation.effect as KeyframeEffect).target === root);
            const stretched = Number(travel?.effect?.getComputedTiming().duration) < stretchedBelowMs;
            if (only && stretched !== (only === 'stretched')) continue;
            seen.add(root);
            if ([...seen].indexOf(root) !== nth - 1) continue;
            for (const animation of flight) animation.pause();
            scope.__flipFlight = flight;
            root.setAttribute('data-flip-frozen', target);
            observer.disconnect();
            resolve();
            return;
          }
        };
        // The component starts its animations in a layout effect, in the same
        // task as the DOM insertion; this callback runs right after that task.
        const observer = new MutationObserver(freeze);
        observer.observe(document.body, { childList: true, subtree: true });
        freeze();
      });
    },
    { target: where, card: FLYING_CARD[where], only, nth, stretchedBelowMs: FLIP_STRETCHED_BELOW_MS },
  );

const flipFrozen = (page: Page) => page.evaluate(() => (window as unknown as FlipTrapScope).__flipFrozen);

/** How many turns the AI gets to make the discard the trap is armed for. One is nearly always enough. */
const MOST_AI_TURNS = 5;

/**
 * The human discards the card in `slot` of its hand, which hands the turn to
 * the AI; every AI turn ends with a discard from its hand. Should that discard
 * not be one the armed trap takes, the game goes on, the human draws back into
 * the slot it discarded from, and discards again. Resolves once a discard is
 * frozen.
 *
 * On the boards the spec runs on, the first discard is nearly always the one:
 * every AI discard measured on a phone-sized board is 300 to 546ms, under
 * the 600ms the mobile trap wants, and every one on the desktop board is
 * 800ms. The loop is what keeps a layout that has moved from failing on a
 * timeout instead of on its own message.
 */
const discardUntilTheAiDiscardIsTrapped = async (page: Page, slot: number) => {
  for (let turn = 1; turn <= MOST_AI_TURNS; turn++) {
    await humanArea(page).locator(`[data-card-index="${slot}"] .card`).first().click();
    await humanArea(page).locator('[data-pile-index="0"]').click();
    const outcome = await page.waitForFunction(() => {
      const scope = window as unknown as { __aiTurnSeen?: boolean };
      if (document.querySelector('[data-flip-frozen]')) return 'trapped';
      const human = document.querySelector('[data-testid="local-player-area"]');
      if (human?.getAttribute('data-player-state') !== 'active') {
        scope.__aiTurnSeen = true;
        return false;
      }
      // The AI has played and the turn is back, with the hand whole again
      // and nothing in the air: its discard was not one the trap wanted.
      const handIsWhole = human.querySelectorAll('.hand-area .card:not(.opacity-0)').length === 5;
      if (!scope.__aiTurnSeen || !handIsWhole || document.querySelector('.animated-card')) return false;
      scope.__aiTurnSeen = false;
      return 'turn over';
    });
    if ((await outcome.jsonValue()) === 'trapped') return;
  }
  throw new Error(
    `no AI discard of the wanted length in ${MOST_AI_TURNS} turns: the layout has moved, pick another flight`,
  );
};

/**
 * The timing the browser really gave the frozen flight: how long the travel
 * lasts, and for every other animation of the flight — one per piece of the
 * slab — which piece it turns, when it starts and how long it lasts. Read
 * from each animation's own computed timing, not from anything the app says
 * about itself.
 */
const readFlightTiming = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-flip-frozen]');
    const flight = (window as unknown as FlipTrapScope).__flipFlight;
    if (!root || !flight) throw new Error('no frozen flight');
    const targetOf = (animation: Animation) => (animation.effect as KeyframeEffect).target;
    const travel = flight.find((animation) => targetOf(animation) === root);
    if (!travel) throw new Error('no travel animation');
    const families = ['shadow', 'edge-window', 'edge-stack', 'edge', 'face'] as const;
    return {
      flightMs: Number(travel.effect?.getComputedTiming().duration),
      pieces: flight
        .filter((animation) => animation !== travel)
        .map((animation) => {
          const piece = targetOf(animation);
          const timing = animation.effect?.getComputedTiming();
          return {
            family: families.find((family) => piece?.classList.contains(`animated-card-${family}`)) ?? 'unknown',
            delay: Number(timing?.delay),
            duration: Number(timing?.duration),
            endTime: Number(timing?.endTime),
          };
        }),
    };
  });

/**
 * What the frozen flight asks the compositor for besides its animated pieces,
 * which should be nothing. At rest a card has a 3D translate and its face
 * layers `will-change: transform`, a compositor layer each; in flight the
 * cards inside the faces are drawn in 2D and ask for no layer, and the edge
 * slots the slab does not use are taken out of the layout. The transform is
 * read through the typed OM: `getComputedStyle` resolves a 3D translate with
 * no depth, like the one a card has at rest, to a 2D `matrix()`.
 */
const readLayerRequests = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-flip-frozen]');
    if (!root) throw new Error('no frozen flight');
    const cards = Array.from(root.querySelectorAll('.card'));
    const faceLayers = Array.from(
      root.querySelectorAll('.card .card-inner, .card .card-inner-2, .card .card-inner > *, .card .card-inner-2 > *'),
    );
    const slots = Array.from(root.querySelectorAll('.animated-card-edge'));
    return {
      cards: cards.length,
      cardsDrawnIn3d: cards.filter((card) => {
        const transform = card.computedStyleMap().get('transform');
        return transform instanceof CSSTransformValue && !transform.is2D;
      }).length,
      faceLayersAskingForALayer: faceLayers
        .map((layer) => getComputedStyle(layer).willChange)
        .filter((willChange) => willChange !== 'auto'),
      edgeSlots: slots.length,
      edgeSlotsLaidOut: slots.filter((slot) => getComputedStyle(slot).display !== 'none').length,
    };
  });

/** Moves the frozen flight to `flightMs` after its take-off and measures it in the card's own axis. */
const measureAt = (page: Page, flightMs: number) =>
  page.evaluate(async (time) => {
    const root = document.querySelector<HTMLElement>('[data-flip-frozen]');
    const flight = (window as unknown as FlipTrapScope).__flipFlight;
    if (!root || !flight) throw new Error('no frozen flight');
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const animation of flight) animation.currentTime = time;

    // The travel tilts the card (a draw lands at its fan angle). Undo the tilt
    // for the measurement so bounding boxes are widths along the card's own
    // axis: the `rotate` property composes with the animated `transform`.
    root.style.rotate = '';
    await nextFrame();
    const tilted = new DOMMatrixReadOnly(getComputedStyle(root).transform);
    const tiltDeg = (Math.atan2(tilted.b, tilted.a) * 180) / Math.PI;
    root.style.rotate = `${-tiltDeg}deg`;
    await nextFrame();

    const style = getComputedStyle(root);
    const scaleXOf = (piece: Element) => new DOMMatrixReadOnly(getComputedStyle(piece).transform).a;
    const pieces = Array.from(root.querySelectorAll('.animated-card-face, .animated-card-edge'))
      // An edge slot the slab does not use is out of the layout: no box, and
      // a transform the browser does not resolve. A collapsed piece is
      // `scaleX(0)`: it has no width and paints nothing. A mirrored one (a
      // negative scale) is painted like any other.
      .filter((piece) => getComputedStyle(piece).display !== 'none' && scaleXOf(piece) !== 0);
    const boxes = pieces.map((piece) => piece.getBoundingClientRect());
    const faces = pieces.filter((piece) => piece.classList.contains('animated-card-face'));
    const shadow = root.querySelector('.animated-card-shadow');
    const edgeWindow = root.querySelector('.animated-card-edge-window');
    // A box is not paint. A piece that is hidden, or faded by itself or by
    // any box between it and the root, has the same box as a solid one.
    const unseen = (piece: Element) => {
      if (getComputedStyle(piece).visibility !== 'visible') return `${piece.className} is not visible`;
      for (let box: Element | null = piece; box; box = box === root ? null : box.parentElement) {
        if (getComputedStyle(box).opacity !== '1') return `${piece.className} is faded by ${box.className}`;
      }
      return null;
    };
    const centreOf = (box: DOMRect) => (box.left + box.right) / 2;
    // Widest stretch inside the silhouette that no piece covers.
    let widestGap = 0;
    let coveredTo = -Infinity;
    for (const box of [...boxes].sort((a, b) => a.left - b.left)) {
      if (coveredTo !== -Infinity) widestGap = Math.max(widestGap, box.left - coveredTo);
      coveredTo = Math.max(coveredTo, box.right);
    }

    // Where the edge window is, relative to the visible face and to the side
    // of the slab that sticks out beside it.
    const silhouetteLeft = Math.min(...boxes.map((box) => box.left));
    const silhouetteRight = Math.max(...boxes.map((box) => box.right));
    const face = faces.length === 1 ? faces[0].getBoundingClientRect() : null;
    const windowBox = edgeWindow?.getBoundingClientRect();
    const edgeUnderFace =
      face && windowBox ? Math.max(0, Math.min(windowBox.right, face.right) - Math.max(windowBox.left, face.left)) : 0;
    const edgeOutsideWindow =
      face && windowBox
        ? Math.max(0, windowBox.left - silhouetteLeft) * Number(face.left > silhouetteLeft + 0.01) +
          Math.max(0, silhouetteRight - windowBox.right) * Number(face.right < silhouetteRight - 0.01)
        : 0;

    // Which way the card turns: the side of the slab sticks out on the left
    // or on the right of the visible face.
    const sideShowsOn = !face
      ? 'nowhere'
      : face.left - silhouetteLeft > 0.1
        ? 'left'
        : silhouetteRight - face.right > 0.1
          ? 'right'
          : 'nowhere';
    // A theme that cuts its cards (origami) has the side cut too, like the
    // face the card leaves with, and mirrored while the face it lands on shows.
    const outlineOf = (element: Element | null) => (element ? getComputedStyle(element).clipPath : 'none');
    const endFaceShows = faces.length === 1 && faces[0].classList.contains('animated-card-face-end');
    const edgePieces = pieces.filter((piece) => piece.classList.contains('animated-card-edge'));

    const silhouetteCentre = (silhouetteLeft + silhouetteRight) / 2;
    const result = {
      sideShowsOn,
      leavingOutline: outlineOf(root.querySelector('.animated-card-face:not(.animated-card-face-end) > .card')),
      edgeOutlines: edgePieces.map(outlineOf),
      endFaceShows,
      mirroredEdgeLayers: edgePieces.filter((piece) => scaleXOf(piece) < 0).length,
      unseen: [...pieces, ...(shadow ? [shadow] : [])].map(unseen).filter((reason) => reason !== null),
      rootBoxShadow: style.boxShadow,
      // The root is the card's own box and, un-tilted, is centred on the card.
      offCentre: silhouetteCentre - centreOf(root.getBoundingClientRect()),
      shadowOffCentre: shadow ? centreOf(shadow.getBoundingClientRect()) - silhouetteCentre : 0,
      edgeWindowClips: edgeWindow ? getComputedStyle(edgeWindow).clipPath !== 'none' : false,
      edgeUnderFace,
      edgeOutsideWindow,
      cardWidth: parseFloat(style.getPropertyValue('--card-width')),
      cardHeight: parseFloat(style.getPropertyValue('--card-height')),
      thickness: parseFloat(style.getPropertyValue('--card-thickness')),
      tiltDeg,
      silhouette: silhouetteRight - silhouetteLeft,
      widestGap,
      minHeight: Math.min(...boxes.map((box) => box.height)),
      maxHeight: Math.max(...boxes.map((box) => box.height)),
      edgeLayers: pieces.length - faces.length,
      // DOM order is paint order: the first edge layer is the back of the slab.
      backLayerWidth:
        pieces.find((piece) => piece.classList.contains('animated-card-edge'))?.getBoundingClientRect().width ?? 0,
      faces: faces.map((face) => (face.querySelector('.back') ? 'back' : 'front')),
      shadowWidth: shadow ? shadow.getBoundingClientRect().width : 0,
    };
    root.style.rotate = '';
    return result;
  }, flightMs);

/** The two backdrops a pose is shot against: no channel in common. */
const MAGENTA = 'rgb(255 0 255)';
const GREEN = 'rgb(0 255 0)';

/**
 * Runs in the page: holds the pose of `hold` milliseconds after take-off for a
 * pixel measurement, recolours its backdrop, or takes it all down.
 */
const stageSlabForPixels = (page: Page, step: { hold: number } | { backdrop: string } | 'restore') =>
  page.evaluate(async (stage) => {
    const root = document.querySelector<HTMLElement>('[data-flip-frozen]');
    const scope = window as unknown as FlipTrapScope;
    const flight = scope.__flipFlight;
    if (!root || !flight) throw new Error('no frozen flight');
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const shadow = root.querySelector<HTMLElement>('.animated-card-shadow');
    let backdrop = root.querySelector<HTMLElement>('[data-flip-backdrop]');

    if (stage === 'restore') {
      backdrop?.remove();
      if (shadow) shadow.style.visibility = '';
      for (const animation of scope.__flipAmbient ?? []) animation.play();
      scope.__flipAmbient = undefined;
      for (const animation of flight) {
        animation.pause();
        animation.playbackRate = 1;
      }
      await nextFrame();
      return null;
    }

    if ('backdrop' in stage) {
      if (!backdrop) throw new Error('no backdrop');
      backdrop.style.background = stage.backdrop;
      await nextFrame();
      return null;
    }

    // Hold the pose with animations that are *running*, at a rate that takes
    // days to move a pixel: that is the compositor drawing the pieces, as in
    // a real flight. A paused animation is drawn by another path (each pose
    // re-rastered at its own tiny scale), which loses a good part of a piece
    // that is one pixel wide and reports a slab fainter than it is.
    for (const animation of flight) {
      animation.playbackRate = 1e-6;
      animation.currentTime = stage.hold;
      animation.play();
    }
    // Nothing else may move between two shots of one pose: themes animate the
    // board and the faces, and any change would read as see-through.
    if (!scope.__flipAmbient) {
      scope.__flipAmbient = document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation || animation instanceof CSSTransition)
        .filter((animation) => animation.playState === 'running');
      for (const animation of scope.__flipAmbient) animation.pause();
    }

    // The backdrop goes behind every piece (DOM order is paint order) and
    // reaches past the card on all sides. The flight shadow is not the card.
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.setAttribute('data-flip-backdrop', '');
      backdrop.style.cssText = 'position: absolute; inset: -16px;';
      root.prepend(backdrop);
    }
    if (shadow) shadow.style.visibility = 'hidden';
    await nextFrame();

    // The card is left tilted (a draw lands at its fan angle): setting any
    // style on the root here would have the pieces drawn afresh. The root
    // turns about its centre, so its bounding box is still centred on the card.
    const box = root.getBoundingClientRect();
    const tilted = new DOMMatrixReadOnly(getComputedStyle(root).transform);
    return {
      centreX: (box.left + box.right) / 2,
      centreY: (box.top + box.bottom) / 2,
      cardHeight: parseFloat(getComputedStyle(root).getPropertyValue('--card-height')),
      tiltRad: Math.atan2(tilted.b, tilted.a),
    };
  }, step);

/**
 * Width, in CSS px, of what the frozen flight really paints at each of
 * `flightTimes` (milliseconds after take-off), averaged over the middle rows
 * of the card.
 *
 * Each pose is shot on a magenta and on a green backdrop slipped behind the
 * pieces. Where the two shots agree, the card is opaque; where they differ by
 * the full magenta-to-green distance, nothing is painted at all. Summing that
 * along a row gives the painted width whatever the colours of the theme and
 * of the board, and with no baseline to keep.
 *
 * Call it on a flight that has only been frozen, before `measureAt` steps it:
 * see `stageSlabForPixels` for why the pose is held by running animations.
 */
const paintedSlabWidths = async (page: Page, flightTimes: number[]) => {
  const widths: number[] = [];
  for (const flightTime of flightTimes) {
    const held = await stageSlabForPixels(page, { hold: flightTime });
    if (!held) throw new Error('flight not held');
    // A band 24px wide through the middle half of the card: wide enough for
    // an edge-on slab leaning at the tilt of a draw, and inside the backdrop
    // on every side.
    const clip = {
      x: Math.round(held.centreX) - 12,
      y: Math.round(held.centreY - held.cardHeight / 4),
      width: 24,
      height: Math.round(held.cardHeight / 2),
    };
    const shootOn = async (backdrop: string) => {
      await stageSlabForPixels(page, { backdrop });
      return (await page.screenshot({ clip, animations: 'allow' })).toString('base64');
    };
    // Magenta, green, magenta again — until the two magenta shots are
    // identical. Two shots on different backdrops are only comparable if
    // nothing else changed in between, and right after a seek something
    // can: the first frame may still show the pieces as they were.
    // A pair that never settles is no measure: a pose that moved between the
    // shots would read as transparency.
    let onMagenta = await shootOn(MAGENTA);
    let onGreen = '';
    let settled = false;
    for (let attempt = 0; attempt < 6 && !settled; attempt++) {
      onGreen = await shootOn(GREEN);
      const again = await shootOn(MAGENTA);
      settled = again === onMagenta;
      onMagenta = again;
    }
    if (!settled) throw new Error(`the shots of the flight held at ${flightTime} ms never settled`);

    const paintedPerRow = await page.evaluate(
      async ({ magentaPng, greenPng, clipWidth }) => {
        const pixelsOf = async (png: string) => {
          const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          });
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height);
        };
        const [magenta, green] = [await pixelsOf(magentaPng), await pixelsOf(greenPng)];
        const pixelsPerCssPx = magenta.width / clipWidth;
        let painted = 0;
        for (let index = 0; index < magenta.data.length; index += 4) {
          let seeThrough = 0;
          for (let channel = 0; channel < 3; channel++) {
            seeThrough += Math.abs(magenta.data[index + channel] - green.data[index + channel]) / 255;
          }
          painted += 1 - seeThrough / 3;
        }
        return painted / magenta.height / pixelsPerCssPx;
      },
      { magentaPng: onMagenta, greenPng: onGreen, clipWidth: clip.width },
    );
    // A row cuts a slab that leans by the tilt at a slant: 1 / cos wider.
    widths.push(paintedPerRow * Math.cos(held.tiltRad));
  }
  await stageSlabForPixels(page, 'restore');
  return widths;
};

/** Lets the frozen flight go on from wherever it was last stepped to. */
const releaseFlight = (page: Page) =>
  page.evaluate(() => {
    const scope = window as unknown as FlipTrapScope;
    document.querySelector('[data-flip-frozen]')?.removeAttribute('data-flip-frozen');
    for (const animation of scope.__flipFlight ?? []) {
      // `play()` rewinds an animation that is past its end, and the pieces
      // end with the flip window, well before the travel does: resumed that
      // way they would turn the card over a second time.
      const end = Number(animation.effect?.getComputedTiming().endTime);
      if (Number(animation.currentTime) >= end) animation.finish();
      else animation.play();
    }
    scope.__flipFlight = undefined;
  });

/**
 * Every piece of the slab must turn in one window, and that window must be
 * the one the rule gives a flight of this length. Returns that window.
 *
 * The families are counted first: a piece missing from the list would be a
 * piece nobody checked, free to keep a timing of its own. A slab has one edge
 * layer per pixel of thickness, and only a theme that clips the edge window
 * animates the window and the stack inside it.
 */
const expectFlipTimedByTheRule = (
  flight: Awaited<ReturnType<typeof readFlightTiming>>,
  expected: { edgeLayers: number; clipsEdgeWindow: boolean },
  where: Where,
) => {
  const flipWindow = flipWindowOf(flight.flightMs);
  const count = (family: string) => flight.pieces.filter((piece) => piece.family === family).length;
  expect(
    {
      shadow: count('shadow'),
      face: count('face'),
      edge: count('edge'),
      'edge-window': count('edge-window'),
      'edge-stack': count('edge-stack'),
      unknown: count('unknown'),
    },
    `${where}: the pieces a ${flight.flightMs}ms flight animates`,
  ).toEqual({
    shadow: 1,
    face: 2,
    edge: expected.edgeLayers,
    'edge-window': expected.clipsEdgeWindow ? 1 : 0,
    'edge-stack': expected.clipsEdgeWindow ? 1 : 0,
    unknown: 0,
  });
  for (const piece of flight.pieces) {
    const at = `${where}: ${piece.family} of a ${flight.flightMs}ms flight`;
    expect(piece.delay, `${at} starts turning at`).toBeCloseTo(flipWindow.startsAt, 6);
    expect(piece.duration, `${at} turns for`).toBeCloseTo(flipWindow.lasts, 6);
    expect(piece.endTime, `${at} is done at`).toBeCloseTo(flipWindow.startsAt + flipWindow.lasts, 6);
  }
  // Whatever the length of the flight, the card is edge-on at its middle.
  expect(flipWindow.startsAt + flipWindow.lasts / 2).toBeCloseTo(flight.flightMs / 2, 6);
  return flipWindow;
};

/**
 * A `polygon()` clip-path as the browser computes it, as points in px of a
 * `width` × `height` box: px, % and `calc(a ± b)` of those. `null` for
 * `none`; anything else fails the test, so that a new shape is looked at.
 */
const polygonPoints = (clipPath: string, width: number, height: number) => {
  if (clipPath === 'none') return null;
  const body = /^polygon\((.*)\)$/.exec(clipPath)?.[1];
  if (body === undefined) throw new Error(`not a polygon: ${clipPath}`);
  const length = (text: string, of: number): number => {
    const sum = /^calc\((.+) ([+-]) (.+)\)$/.exec(text);
    if (sum) return length(sum[1], of) + (sum[2] === '+' ? 1 : -1) * length(sum[3], of);
    if (text.endsWith('%')) return (parseFloat(text) / 100) * of;
    if (text.endsWith('px') || text === '0') return parseFloat(text);
    throw new Error(`length ${text} in ${clipPath}`);
  };
  return body.split(',').map((point) => {
    const [x, y] = point.trim().split(/ (?![^(]*\))/);
    return [length(x, width), length(y, height)];
  });
};

/**
 * Checks, on the flight just frozen, that a theme which cuts its cards cuts
 * the back as the front mirrored, as a real card is. The side of the slab is
 * cut like the face the card leaves with and mirrored from mid-flip, so it is
 * right beside the other face only if that holds.
 */
const expectBackCutAsTheFrontMirrored = async (page: Page, where: Where) => {
  const outlines = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-flip-frozen]');
    const card = (selector: string) => root?.querySelector(selector);
    const front = card('.animated-card-face > .card:not(:has(> .back))');
    const back = card('.animated-card-face > .card:has(> .back)');
    if (!(front instanceof HTMLElement) || !(back instanceof HTMLElement)) return null;
    return {
      front: getComputedStyle(front).clipPath,
      back: getComputedStyle(back).clipPath,
      width: front.offsetWidth,
      height: front.offsetHeight,
    };
  });
  expect(outlines, `${where}: a card that turns over has a front and a back`).not.toBeNull();
  if (!outlines) return;
  const front = polygonPoints(outlines.front, outlines.width, outlines.height);
  const back = polygonPoints(outlines.back, outlines.width, outlines.height);
  expect(front === null, `${where}: a theme cuts both faces of its cards or neither`).toBe(back === null);
  if (!front || !back) return;
  const key = ([x, y]: number[]) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  const mirroredFront = front.map(([x, y]) => [outlines.width - x, y]);
  expect(new Set(back.map(key)), `${where}: the back is cut as the front mirrored`).toEqual(
    new Set(mirroredFront.map(key)),
  );
};

/**
 * Measures the frozen flight through its flip and returns how long the flight
 * lasts, in milliseconds. `turn` is the side it leaves with and the side it
 * lands on.
 */
const expectSlabThroughTheFlip = async (
  page: Page,
  theme: Theme,
  where: Where,
  clipsEdgeWindow: boolean,
  turn: Turn = TURNS_FACE_UP,
) => {
  // When the flip happens: what the browser was told for each piece, against
  // the rule. Everything below then steps the flight through the window the
  // *rule* gives — so pieces timed any other way are also in the wrong pose.
  const flight = await readFlightTiming(page);
  const { startsAt, lasts } = expectFlipTimedByTheRule(
    flight,
    { edgeLayers: expectedCardThickness(theme, page.viewportSize()?.width ?? 0), clipsEdgeWindow },
    where,
  );
  /** An instant of the flip (0 = it starts, 1 = it ends) as milliseconds after take-off. */
  const flipTime = (instant: number) => startsAt + lasts * instant;

  // Pixels first, while the flight has only been frozen (see `paintedSlabWidths`).
  // The themes that clip the edge window are the ones with a see-through face.
  const paintedInstants = paintedInstantsOf(clipsEdgeWindow, turn);
  const painted = await paintedSlabWidths(page, paintedInstants.map(flipTime));
  await expectBackCutAsTheFrontMirrored(page, where);

  // Before the window: one flat card on the side it leaves with, and no slab behind it.
  const before = await measureAt(page, startsAt / 2);
  const { cardWidth, cardHeight, thickness } = before;
  expect(cardWidth, 'card width token').toBeGreaterThan(0);
  // The expected silhouette below is computed from the thickness the page
  // reports, so the thickness itself has to be checked against the decision.
  expect(thickness, `${theme} card thickness token`).toBe(
    expectedCardThickness(theme, page.viewportSize()?.width ?? 0),
  );
  expect(before, `${where}: before the flip window`).toMatchObject({
    faces: [turn.leavesAs],
    edgeLayers: 0,
    unseen: [],
  });
  expect(before.silhouette).toBeCloseTo(cardWidth, 1);
  // The root never turns, so it must not cast the flight shadow: a card
  // edge-on would leave a full-card shadow behind.
  expect(before.rootBoxShadow, `${where}: the root casts no shadow`).toBe('none');
  // Dozens of cards fly at once in a Remélange: none asks the compositor for
  // more layers than its animated pieces.
  const requests = await readLayerRequests(page);
  expect(requests.cards, `${where}: one card on each face`).toBe(2);
  expect(requests.cardsDrawnIn3d, `${where}: cards drawn in 3D inside the flight`).toBe(0);
  expect(requests.faceLayersAskingForALayer, `${where}: will-change inside the faces`).toEqual([]);
  expect(requests.edgeSlotsLaidOut, `${where}: edge slots laid out (one per pixel of thickness)`).toBe(
    expectedCardThickness(theme, page.viewportSize()?.width ?? 0),
  );
  expect(requests.edgeSlots, `${where}: edge slots mounted`).toBeGreaterThan(requests.edgeSlotsLaidOut);

  for (const instant of FLIP_INSTANTS) {
    const at = `${where}: flip progress ${instant}`;
    const pose = await measureAt(page, flipTime(instant));
    const expected = expectedSilhouette(cardWidth, thickness, instant);

    // The owner's rule: a card that changes side never disappears.
    expect(pose.silhouette, `${at}: never narrower than the slab is thick`).toBeGreaterThanOrEqual(thickness - 1);
    expect(Math.abs(pose.silhouette - expected), `${at}: silhouette ${pose.silhouette} vs ${expected}`).toBeLessThan(
      0.5,
    );
    // …and the slab is solid. Sheets as thin as the face, a pixel apart, are
    // a comb near edge-on. Each edge layer is a box from its depth up to the
    // face instead, so the one at the back is the whole silhouette by itself.
    expect(pose.widestGap, `${at}: no see-through gap between the pieces`).toBeLessThan(0.05);
    if (instant > 0 && instant < 1) {
      expect(
        Math.abs(pose.backLayerWidth - pose.silhouette),
        `${at}: the back layer (${pose.backLayerWidth}) spans the slab (${pose.silhouette})`,
      ).toBeLessThan(0.05);
    }
    // …and it can be seen: no piece hidden, none faded.
    expect(pose.unseen, `${at}: every piece is painted`).toEqual([]);
    // It turns about the card's centre, and its shadow stays under it. Widths
    // alone would not notice a card swinging about one of its edges.
    expect(Math.abs(pose.offCentre), `${at}: the slab is centred on the card`).toBeLessThan(0.5);
    expect(Math.abs(pose.shadowOffCentre), `${at}: the shadow is centred on the slab`).toBeLessThan(0.5);
    // Exactly one face shows — the side it leaves with up to edge-on, the
    // side it lands on after — on a slab whose pieces are still card-sized
    // boxes (the hand-area portal used to collapse an auto-sized wrapper to
    // zero height). Edge-on is the middle of the window the rule gives, which
    // is the middle of the flight: the two instants that bracket it are the
    // face changing at half the flight.
    if (instant === EDGE_ON) expect(pose.faces, `${at}: one face, either one`).toHaveLength(1);
    else expect(pose.faces, at).toEqual([sideAt(turn, instant)]);
    expect(pose.minHeight, `${at}: every piece keeps the card height`).toBeCloseTo(cardHeight, 1);
    expect(pose.maxHeight, `${at}: every piece keeps the card height`).toBeCloseTo(cardHeight, 1);
    // The flight shadow narrows with the slab instead of staying card-sized.
    expect(Math.abs(pose.shadowWidth - pose.silhouette), `${at}: shadow follows the slab`).toBeLessThan(0.5);
    expect(pose.edgeWindowClips, `${at}: edge window clipped by the theme`).toBe(clipsEdgeWindow);
    // The two ends of the window are the instants the edge layers switch on
    // and off, with the card flat: nothing more to say about them there.
    if (instant > 0 && instant < 1) {
      expect(pose.edgeLayers, `${at}: the slab has a side`).toBeGreaterThan(0);
      // Each flight turns its own way: a card turning face up shows its side
      // on the left of the face it leaves with, then on the right of the face
      // it lands on; a card turning face down the other way round. At
      // edge-on either face may show, with its side.
      expect(pose.sideShowsOn, `${at}: the side of the slab`).toBe(
        pose.endFaceShows ? sideShowsThenOn(turn) : turn.sideShowsFirstOn,
      );
      if (instant !== EDGE_ON) expect(pose.endFaceShows, `${at}: the face it lands on shows`).toBe(instant > EDGE_ON);
      // The layers are cut like the face the card leaves with (most themes
      // cut nothing), and mirrored, cut and all, while the other face shows.
      expect(pose.edgeOutlines, `${at}: the side is cut like the face the card leaves with`).toEqual(
        pose.edgeOutlines.map(() => pose.leavingOutline),
      );
      expect(pose.mirroredEdgeLayers, `${at}: edge layers mirrored behind the face it lands on`).toBe(
        pose.endFaceShows ? pose.edgeLayers : 0,
      );
      if (clipsEdgeWindow) {
        // The window lets the side of the slab through, and nothing that
        // lies under the see-through face.
        expect(pose.edgeUnderFace, `${at}: edge layers kept out from under the face`).toBeLessThanOrEqual(
          MAX_EDGE_UNDER_FACE,
        );
        expect(pose.edgeOutsideWindow, `${at}: the side of the slab is not clipped away`).toBeLessThan(0.05);
      }
    }
  }

  // The card is slow while it is narrow, and edge-on the side of the card is
  // all there is to see of it. Check what was painted there, not where the
  // boxes were.
  for (const [index, instant] of paintedInstants.entries()) {
    const expected = expectedSilhouette(cardWidth, thickness, instant);
    expect(
      expected - painted[index],
      `${where}: flip progress ${instant}: ${painted[index].toFixed(2)}px painted of a ${expected.toFixed(2)}px slab`,
    ).toBeLessThanOrEqual(MAX_UNPAINTED_PX);
  }

  // After the window: the side it lands on alone, flat, edge layers collapsed
  // again — for a Retrait card, the back it joins the face-down Pioche as.
  const after = await measureAt(page, flight.flightMs - startsAt / 2);
  expect(after, `${where}: after the flip window`).toMatchObject({
    faces: [turn.landsAs],
    edgeLayers: 0,
    unseen: [],
  });
  expect(after.silhouette).toBeCloseTo(cardWidth, 1);

  return flight.flightMs;
};

/**
 * Both sides of the rule, on every run — not left to the shuffle, nor to the
 * layout of the day.
 *
 * A flight lasts as long as the card has far to go (300 to 800ms), so which
 * flights are short is a matter of layout (the durations below are those of
 * the `THEMES` this spec plays; retro's, for one, are longer):
 * - the AI's discard goes from its hand to the discard piles next to it. On
 *   the mobile project's board (390x844) that takes 300 to 546ms, by card and
 *   by theme: under 600ms, so the flip is stretched to the minimum. The spec
 *   waits for such a discard (see `discardUntilTheAiDiscardIsTrapped`). On
 *   the desktop project's board (1440x900) every AI discard takes the full
 *   800ms;
 * - the human draws back into the slot of the hand it discarded from, and
 *   the further the slot is from the deck, the longer the flight. On the
 *   mobile project's board the last slot takes 659 to 675ms: over 600ms, a
 *   flip of 40 % of the flight (the slot before it, 594 to 611ms, straddles
 *   600ms and would not do). On the desktop project's board the first slot
 *   takes 498 to 526ms: under 600ms, stretched to the minimum (the last slot
 *   takes 800ms).
 *
 * So each project measures a stretched flip and a proportional one in every
 * test: the phone a short AI discard and a long draw, the desktop a long AI
 * discard and a short draw. Both slots are at an end of the fan, as tilted as
 * a slot gets (8 degrees).
 *
 * If the layout moves so that a flight is no longer on the side written here,
 * the rule is not broken — but one side of it is no longer measured, and the
 * spec fails to say so: pick other flights.
 */
const BOTH_SIDES_OF_THE_RULE: Record<'phone' | 'desktop', Record<'layer' | 'hand', FlipLength>> = {
  phone: { layer: 'stretched', hand: 'proportional' },
  desktop: { layer: 'proportional', hand: 'stretched' },
};

/** The slot of the hand the human discards from, and so draws back into (see `BOTH_SIDES_OF_THE_RULE`). */
const SLOT_DRAWN_INTO: Record<'phone' | 'desktop', number> = { phone: 4, desktop: 0 };

const expectFlightOnItsSideOfTheMinimum = (flightMs: number, flip: FlipLength, what: string) => {
  if (flip === 'stretched') {
    expect(flightMs, `${what}: a flight short enough for the minimum flip`).toBeLessThan(FLIP_STRETCHED_BELOW_MS);
  } else {
    expect(flightMs, `${what}: a flight long enough for a flip of 40 %`).toBeGreaterThanOrEqual(
      FLIP_STRETCHED_BELOW_MS,
    );
  }
};

/**
 * How long a Retrait card takes back to the Pioche, by board. On the phone the
 * two piles are next to each other (300ms, the shortest flight there is); on
 * the desktop board they are at either end of the centre row (800ms, the
 * longest). So the phone measures a stretched flip and the desktop board a
 * proportional one.
 */
const REMELANGE_FLIGHT: Record<'phone' | 'desktop', FlipLength> = { phone: 'stretched', desktop: 'proportional' };

/**
 * Sets up a Remélange of nearly the whole Pioche during the human's turn,
 * with the DEV debug strip: Drain deck leaves one card in the Pioche and the
 * rest in the Retrait, and Fill hand Skip-Bo deals the human five wild cards,
 * four of which it plays on a build pile. Returns how many cards the Retrait
 * holds and the play that pours them back: the fifth wild card empties the
 * hand, and its refill of five takes the Pioche's last card, then reshuffles
 * the Retrait into it. No AI turn is needed.
 *
 * The debug strip is wider than the phone board, and a real pointer's click on
 * its buttons lands on whatever is drawn over them: they are clicked by their
 * own event.
 */
const setUpARemelange = async (page: Page) => {
  const retraitTitle = page.getByTestId('retreat-pile-title');
  await page.getByTestId('debug-drain-deck-button').dispatchEvent('click');
  await expect(retraitTitle).not.toHaveText('Retrait (0)');
  const retraitCards = Number(/\((\d+)\)/.exec((await retraitTitle.textContent()) ?? '')?.[1]);
  await page.getByTestId('debug-fill-hand-skipbo-button').dispatchEvent('click');

  const wildCardsInHand = () =>
    page.evaluate(
      () =>
        document.querySelectorAll('[data-testid="local-player-area"] .hand-area .card.skipbo-text:not(.opacity-0)')
          .length,
    );
  await expect.poll(wildCardsInHand).toBe(5);
  const playWildCard = async (slot: number) => {
    await humanArea(page).locator(`[data-card-index="${slot}"] .card`).first().click();
    await page.locator('[data-build-pile="0"]').click();
  };
  for (const slot of [0, 1, 2, 3]) {
    await playWildCard(slot);
    await expect.poll(wildCardsInHand).toBe(4 - slot);
    await page.waitForFunction(() => document.querySelectorAll('.animated-card').length === 0);
  }
  return { retraitCards, pourTheRetraitBack: () => playWildCard(4) };
};

/** What the shuffle watch leaves in the page. */
interface ShuffleWatchScope {
  /**
   * Resolves once the Pioche is done shuffling: when it started, on the
   * page's clock, and when it ended, on the animation clock — the frame the
   * deal watch dates each departure by, which runs up to a frame behind the
   * page's clock.
   */
  __shuffle?: Promise<{ startedAt: number; endedOnTheAnimationClock: number }>;
}

/** Watches for the Pioche's shuffle; armed before what makes it shuffle. */
const armShuffleWatch = (page: Page) =>
  page.evaluate(() => {
    const scope = window as unknown as ShuffleWatchScope;
    scope.__shuffle = new Promise((resolve) => {
      let startedAt: number | null = null;
      const observer = new MutationObserver(() => {
        const shuffling = document.querySelector('[data-shuffling]') !== null;
        if (startedAt === null) {
          if (shuffling) startedAt = performance.now();
          return;
        }
        if (shuffling) return;
        observer.disconnect();
        resolve({ startedAt, endedOnTheAnimationClock: Number(document.timeline.currentTime) });
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['data-shuffling'], subtree: true });
    });
  });
/** When the Pioche started and stopped shuffling; waits for the end. */
const piocheShuffle = (page: Page) =>
  page.evaluate(() => (window as unknown as ShuffleWatchScope).__shuffle ?? Promise.reject(new Error('no watch')));

/** What the landing watch leaves in the page. */
interface LandingWatchScope {
  /** Resolves with the page's clock when the frozen flight's travel is over. */
  __landedAt?: Promise<number>;
}

/** Watches for the frozen flight to land; armed while it is frozen, before it is released. */
const armLandingWatch = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.animated-card[data-flip-frozen]');
    const travel = root?.getAnimations().find((animation) => (animation.effect as KeyframeEffect).target === root);
    if (!travel) throw new Error('no frozen flight to watch');
    (window as unknown as LandingWatchScope).__landedAt = travel.finished.then(() => performance.now());
  });
/** When the frozen flight landed, on the page's clock; waits for it. */
const frozenFlightLandedAt = (page: Page) =>
  page.evaluate(() => (window as unknown as LandingWatchScope).__landedAt ?? Promise.reject(new Error('no watch')));

/**
 * The refill's stagger, restated: `useSkipBoGame` deals a refill one card
 * every 500ms, and the cards dealt from the reshuffled Pioche keep that
 * stagger from the moment the Pioche is free, however late that is.
 */
const REFILL_STAGGER_MS = 500;

/** What the deal watch leaves in the page. */
interface DealWatchScope {
  /** When each card dealt into a hand left, on the animation clock, in the order they left. */
  __dealtAt?: Promise<number>[];
}

/** Records when each card dealt from the Pioche leaves; armed before the refill. */
const armDealWatch = (page: Page) =>
  page.evaluate(() => {
    const dealtAt: Promise<number>[] = [];
    (window as unknown as DealWatchScope).__dealtAt = dealtAt;
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.matches('.animated-card')) continue;
          if (!node.querySelector('.card.animation-draw')) continue;
          // A card is mounted when it leaves, and its travel is started in the
          // same task: the browser dates it on the next frame.
          const travel = node.getAnimations().find((animation) => (animation.effect as KeyframeEffect).target === node);
          if (travel) dealtAt.push(travel.ready.then((ready) => Number(ready.startTime)));
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
/** When each card dealt since the watch was armed left; waits for every one to have left. */
const cardsDealtAt = (page: Page) =>
  page.evaluate(() => Promise.all((window as unknown as DealWatchScope).__dealtAt ?? []));

test.describe('Card flip geometry', () => {
  // A whole AI turn is played in real time between the two measurements, and
  // its length depends on the shuffle (it plays as many cards as it can): 2 to
  // 14s. A test usually takes 12 to 30s, but it may need up to MOST_AI_TURNS
  // turns, and the budget makes room for all of them — so that a layout that
  // has moved fails on the loop's own message, not on a timeout.
  test.describe.configure({ timeout: 120_000 });

  for (const theme of THEMES) {
    test(`@desktop @mobile ${theme} a card turning over in flight is a slab, never edge-on nothing`, async ({
      page,
    }) => {
      const clipsEdgeWindow = THEMES_CLIPPING_THE_EDGE_WINDOW.includes(theme);
      const board = (page.viewportSize()?.width ?? 0) < LG_BREAKPOINT_PX ? 'phone' : 'desktop';
      const sides = BOTH_SIDES_OF_THE_RULE[board];
      expectRestatedTempo();
      expectRestatedTiming();
      await gotoLocalGame(page, theme);

      // An AI discard whose flip is of the length this board is here to show.
      await armFlipTrap(page, 'layer', { only: sides.layer });
      await discardUntilTheAiDiscardIsTrapped(page, SLOT_DRAWN_INTO[board]);

      await flipFrozen(page);
      const discardMs = await expectSlabThroughTheFlip(page, theme, 'layer', clipsEdgeWindow);
      expectFlightOnItsSideOfTheMinimum(discardMs, sides.layer, 'the AI discard');

      // The game waits for the frozen flight. Arm the next trap before letting
      // it go: once the AI is done, the human draws a card back into the slot
      // it discarded from, at an end of the fan.
      await armFlipTrap(page, 'hand');
      await releaseFlight(page);

      await flipFrozen(page);
      const drawMs = await expectSlabThroughTheFlip(page, theme, 'hand', clipsEdgeWindow);
      expectFlightOnItsSideOfTheMinimum(drawMs, sides.hand, 'the human draw');
      test.info().annotations.push({
        type: 'flights measured',
        description: `AI discard ${discardMs}ms, human draw ${drawMs}ms`,
      });
      // The draw is the tilted case: make sure this run really measured one.
      const tiltMidFlip = (await measureAt(page, drawMs / 2)).tiltDeg;
      expect(Math.abs(tiltMidFlip), 'the human draw flips while tilted').toBeGreaterThan(1);

      // Let the game go on and check the flight still ends: removal follows
      // the travel animation, which this test paused and resumed.
      await releaseFlight(page);
      await page.waitForFunction(() => document.querySelectorAll('.animated-card').length === 0);
    });

    test(`@desktop @mobile ${theme} a Retrait card turning face down on its way back to the Pioche is a slab too`, async ({
      page,
    }) => {
      const clipsEdgeWindow = THEMES_CLIPPING_THE_EDGE_WINDOW.includes(theme);
      const board = (page.viewportSize()?.width ?? 0) < LG_BREAKPOINT_PX ? 'phone' : 'desktop';
      expectRestatedTempo();
      expectRestatedTiming();
      await gotoLocalGame(page, theme);
      const { retraitCards, pourTheRetraitBack } = await setUpARemelange(page);

      // The last card to leave: dozens are in the air before it, all below
      // it and all landed before it, so nothing passes over it while it is
      // measured. The Pioche's shuffle, and the cards dealt after it, wait
      // for it to land.
      await armFlipTrap(page, 'retrait', { nth: retraitCards });
      await armShuffleWatch(page);
      await armDealWatch(page);
      await pourTheRetraitBack();
      // A Remélange of about ninety cards takes three seconds or more, much
      // more on a busy machine; a card that does not turn over as a slab is
      // never frozen.
      await expect(page.locator('[data-flip-frozen]'), 'the last Retrait card turns over as a slab').toHaveCount(1, {
        timeout: 30_000,
      });
      await flipFrozen(page);
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('.animated-card')).every((root) => root.hasAttribute('data-flip-frozen')),
      );

      const flightMs = await expectSlabThroughTheFlip(page, theme, 'retrait', clipsEdgeWindow, TURNS_FACE_DOWN);
      expectFlightOnItsSideOfTheMinimum(flightMs, REMELANGE_FLIGHT[board], 'the Retrait card');
      // It leaves at the angle it lay at in the Retrait, and turns over all
      // the same about its own axis (the poses above are measured along it).
      const tiltAtTakeOff = (await measureAt(page, 0)).tiltDeg;
      expect(Math.abs(tiltAtTakeOff), 'the Retrait card leaves tilted').toBeGreaterThan(1);
      test.info().annotations.push({
        type: 'flights measured',
        description: `Retrait card ${flightMs}ms, the last of ${retraitCards}, leaving at ${tiltAtTakeOff.toFixed(1)}deg`,
      });

      // The Pioche shuffles once the last Retrait card has landed, not while
      // it is still in the air — however long that is — and the refill is
      // then dealt from it.
      await armLandingWatch(page);
      await releaseFlight(page);
      const landedAt = await frozenFlightLandedAt(page);
      const shuffle = await piocheShuffle(page);
      expect(shuffle.startedAt, 'the Pioche shuffles once the last Retrait card has landed').toBeGreaterThanOrEqual(
        landedAt,
      );
      await page.waitForFunction(
        () => document.querySelectorAll('.animated-card').length === 0 && !document.querySelector('[data-shuffling]'),
      );
      await expect(page.getByTestId('retreat-pile-title')).toHaveText('Retrait (0)');

      // Of the five cards of the refill, the first came from the old Pioche,
      // before the Remélange. The other four come from the reshuffled one:
      // once the shuffle is over, and still one stagger apart although the
      // frozen card held the Remélange up for many seconds (released at once,
      // they used to leave in one frame). Each counts its place from the end
      // of the shuffle, so it is never early but may be late: a late card
      // brings the next one closer, which is why a gap only has to exclude
      // two cards leaving together.
      const dealtAt = await cardsDealtAt(page);
      expect(dealtAt, 'the refill deals five cards').toHaveLength(5);
      const fromTheReshuffledPioche = dealtAt.slice(1);
      fromTheReshuffledPioche.forEach((leftAt, nth) => {
        expect(
          leftAt - shuffle.endedOnTheAnimationClock,
          `card ${nth + 1} of 4 dealt from the reshuffled Pioche leaves at its place after the shuffle`,
        ).toBeGreaterThanOrEqual(nth * REFILL_STAGGER_MS);
        if (nth === 0) return;
        expect(
          leftAt - fromTheReshuffledPioche[nth - 1],
          `card ${nth + 1} of 4 dealt from the reshuffled Pioche does not leave with the one before it`,
        ).toBeGreaterThanOrEqual(REFILL_STAGGER_MS / 2);
      });
      test.info().annotations.push({
        type: 'cards dealt after the Remélange',
        description:
          fromTheReshuffledPioche.map((leftAt) => Math.round(leftAt - shuffle.endedOnTheAnimationClock)).join(', ') +
          'ms after the shuffle ended',
      });
    });
  }
});
