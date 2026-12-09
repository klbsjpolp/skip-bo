import { render } from '@testing-library/react';
import { StrictMode, act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnimatedCard } from '@/components/AnimatedCard';
import { CardAnimationProvider } from '@/contexts/CardAnimationContext';
import type { AnimationContextType, CardAnimationData } from '@/contexts/CardAnimationContext';
import { CardAnimationContext } from '@/contexts/useCardAnimation';
import {
  MAX_SLAB_EDGE_LAYERS,
  buildEdgeLayerKeyframes,
  buildEdgeWindowKeyframes,
  buildFaceKeyframes,
  buildShadowKeyframes,
  describeSlab,
  flipWindowFor,
} from '@/utils/cardFlip';
import type { FlipTurn } from '@/utils/cardFlip';

// The real module, with `flipWindowFor` watched: the tests need to see how
// often the component asks when the flip happens, and to hand it an answer no
// piece could have worked out for itself.
vi.mock('@/utils/cardFlip', async () => {
  const actual = await vi.importActual<typeof import('@/utils/cardFlip')>('@/utils/cardFlip');
  return { ...actual, flipWindowFor: vi.fn(actual.flipWindowFor) };
});

const createAnimation = (initialDelay: number, overrides: Partial<CardAnimationData> = {}): CardAnimationData => ({
  id: `animated-card-${initialDelay}`,
  card: { value: 7, isSkipBo: false },
  startPosition: { x: 10, y: 10 },
  endPosition: { x: 100, y: 100 },
  animationType: 'complete',
  sourceRevealed: true,
  targetRevealed: true,
  initialDelay,
  duration: 300,
  sourceInfo: {
    playerIndex: 0,
    source: 'build',
    index: 0,
  },
  ...overrides,
});

/** An AI card leaving its hand: face-down at the source, face-up on arrival. */
const createFlip = (overrides: Partial<CardAnimationData> = {}): CardAnimationData =>
  createAnimation(0, {
    id: 'flipping-card',
    animationType: 'play',
    sourceRevealed: false,
    targetRevealed: true,
    duration: 500,
    startAngleDeg: 8,
    sourceInfo: { playerIndex: 1, source: 'hand', index: 2 },
    ...overrides,
  });

/** The local player's draw: deck to hand slot 3, face-down to face-up, landing at the slot's fan angle. */
const createDraw = (overrides: Partial<CardAnimationData> = {}): CardAnimationData =>
  createAnimation(0, {
    id: 'drawn-card',
    animationType: 'draw',
    sourceRevealed: false,
    targetRevealed: true,
    duration: 500,
    endAngleDeg: 4,
    sourceInfo: { playerIndex: 0, source: 'deck', index: 3 },
    ...overrides,
  });

/**
 * A Remélange: the Retrait's bottom card flying back to the Pioche, face up
 * turning face down, from the tilt it lay at in the Retrait to none.
 */
const createReshuffle = (overrides: Partial<CardAnimationData> = {}): CardAnimationData =>
  createAnimation(0, {
    id: 'reshuffled-card',
    card: { value: 12, isSkipBo: false },
    animationType: 'reshuffle',
    sourceRevealed: true,
    targetRevealed: false,
    duration: 800,
    startAngleDeg: -2.5,
    endAngleDeg: 0,
    sourceInfo: { playerIndex: -1, source: 'retreat', index: 0 },
    ...overrides,
  });

/** The fanned hand a draw is portaled into; removed again by the returned function. */
const mountHandArea = () => {
  const area = document.createElement('div');
  area.className = 'player-area';
  area.dataset.playerIndex = '0';
  const hand = document.createElement('div');
  hand.className = 'hand-area overlap-hand';
  area.appendChild(hand);
  document.body.appendChild(area);
  return { hand, unmountHandArea: () => area.remove() };
};

const renderWithSpies = (animation: CardAnimationData) => {
  const removeAnimation = vi.fn();
  const markAnimationStarted = vi.fn();
  const value = { removeAnimation, markAnimationStarted } as unknown as AnimationContextType;
  const view = render(
    <CardAnimationContext.Provider value={value}>
      <AnimatedCard animation={animation} />
    </CardAnimationContext.Provider>,
  );
  return { ...view, removeAnimation, markAnimationStarted };
};

describe('AnimatedCard', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays hidden until its initial delay elapses', () => {
    vi.useFakeTimers();

    const { container } = render(
      <CardAnimationProvider>
        <AnimatedCard animation={createAnimation(200)} />
      </CardAnimationProvider>,
    );

    expect(container.querySelector('.animated-card')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(199);
    });

    expect(container.querySelector('.animated-card')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(container.querySelector('.animated-card')).not.toBeNull();
  });

  describe('structure', () => {
    it('renders a flight that keeps its side as one face over its shadow, with no slab', () => {
      const { container } = renderWithSpies(createAnimation(0));
      const root = container.querySelector('.animated-card');

      expect(root?.children).toHaveLength(2);
      expect(root?.children[0].className).toBe('animated-card-shadow');
      expect(root?.children[1].className).toBe('animated-card-face');
      expect(container.querySelectorAll('.animated-card-edge')).toHaveLength(0);
      expect(container.querySelectorAll('.card')).toHaveLength(1);
      expect(container.querySelector('.animated-card-face > .card.animation-complete .card-number')?.textContent).toBe(
        '7',
      );
    });

    it('mounts both faces of a flipping flight for the whole flight, back to front', () => {
      const { container } = renderWithSpies(createFlip());
      const pieces = Array.from(container.querySelector('.animated-card')?.children ?? []).map(
        (piece) => piece.className,
      );

      expect(pieces).toEqual([
        'animated-card-shadow',
        'animated-card-edge-window',
        'animated-card-face',
        'animated-card-face animated-card-face-end',
      ]);
      // The edge layers are drawn through a window: window > stack > layers.
      const stack = container.querySelector('.animated-card-edge-window > .animated-card-edge-stack');
      expect(Array.from(stack?.children ?? []).map((layer) => layer.className)).toEqual(
        Array.from({ length: MAX_SLAB_EDGE_LAYERS }, () => 'animated-card-edge'),
      );

      const [startFace, endFace] = Array.from(container.querySelectorAll('.animated-card-face'));
      expect(startFace.querySelector(':scope > .card.animation-play > .back')).not.toBeNull();
      expect(startFace.querySelector('.card-number')).toBeNull();
      expect(endFace.querySelector(':scope > .card.animation-play.normal-card .card-number')?.textContent).toBe('7');
      expect(endFace.querySelector('.back')).toBeNull();
    });

    it('adds nothing inside the cards themselves', () => {
      const { container } = renderWithSpies(createFlip());
      const [back, front] = Array.from(container.querySelectorAll('.card'));

      expect(Array.from(back.children).map((child) => child.className)).toEqual(['back']);
      expect(Array.from(front.children).map((child) => child.className)).toEqual([
        'card-inner',
        'card-inner-2',
        'card-corner-inset',
        'card-corner-number',
        'card-number',
      ]);
    });

    it('portals a draw into the hand it lands in, stacked by its slot', () => {
      const { hand, unmountHandArea } = mountHandArea();
      try {
        const { container } = renderWithSpies(createDraw());
        const root = hand.querySelector<HTMLElement>(':scope > .animated-card');

        expect(container.querySelector('.animated-card')).toBeNull();
        expect(root?.style.zIndex).toBe('3');
        expect(root?.querySelectorAll('.animated-card-face')).toHaveLength(2);
        expect(root?.querySelector('.animated-card-face-end .card.animation-draw .card-number')?.textContent).toBe('7');
      } finally {
        unmountHandArea();
      }
    });

    it('flies a draw in the animation layer when its hand is not on the board', () => {
      const { container } = renderWithSpies(createDraw());
      const root = container.querySelector<HTMLElement>('.animated-card');

      expect(root?.style.zIndex).toBe('997');
    });

    it('keeps the card-rotate pin and the stacking order on the root', () => {
      const { container } = renderWithSpies(createFlip());
      const root = container.querySelector<HTMLElement>('.animated-card');

      expect(root?.style.getPropertyValue('--card-rotate')).toBe('0deg');
      expect(root?.style.zIndex).toBe('998');
    });

    it.each([
      ['a flight that turns over', createFlip()],
      ['a flight that keeps its side', createAnimation(0)],
    ])('casts no shadow from the root of %s: the root never turns', (_name, animation) => {
      const { container } = renderWithSpies(animation);

      // The flight shadow belongs to `.animated-card-shadow`, which narrows
      // with the slab. A shadow utility back on the root would leave a
      // full-card shadow behind a card that is edge-on.
      expect(container.querySelector('.animated-card')?.className).toBe('animated-card');
      expect(container.querySelectorAll('.animated-card-shadow')).toHaveLength(1);
    });

    it('keeps the face the card will land on out of the accessibility tree', () => {
      const { container } = renderWithSpies(
        createFlip({ card: { value: 0, isSkipBo: true }, sourceRevealed: false, targetRevealed: true }),
      );
      const [startFace, endFace] = Array.from(container.querySelectorAll('.animated-card-face'));

      // Both faces are in the DOM from the first frame, the revealed one
      // collapsed. A card still flying face-down must not already be
      // announced as the card it is about to show.
      expect(endFace.getAttribute('aria-hidden')).toBe('true');
      expect(endFace.querySelector('[aria-label^="Skip-Bo wild card"]')).not.toBeNull();
      expect(startFace.hasAttribute('aria-hidden')).toBe(false);
      expect(startFace.querySelector('[aria-label^="Skip-Bo wild card"]')).toBeNull();
      expect(container.querySelector('.animated-card')?.hasAttribute('aria-hidden')).toBe(false);
    });

    it('turns a Retrait card face down: its face first, the back it lands as second', () => {
      const { container } = renderWithSpies(createReshuffle());
      const pieces = Array.from(container.querySelector('.animated-card')?.children ?? []).map(
        (piece) => piece.className,
      );

      // The same slab as a card turning face up, in the same order.
      expect(pieces).toEqual([
        'animated-card-shadow',
        'animated-card-edge-window',
        'animated-card-face',
        'animated-card-face animated-card-face-end',
      ]);
      expect(container.querySelectorAll('.animated-card-edge')).toHaveLength(MAX_SLAB_EDGE_LAYERS);
      const [startFace, endFace] = Array.from(container.querySelectorAll('.animated-card-face'));
      expect(startFace.querySelector(':scope > .card.animation-reshuffle.normal-card .card-number')?.textContent).toBe(
        '12',
      );
      expect(startFace.querySelector('.back')).toBeNull();
      expect(endFace.querySelector(':scope > .card.animation-reshuffle > .back')).not.toBeNull();
      expect(endFace.querySelector('.card-number')).toBeNull();
    });

    it('keeps a card turning face down out of the accessibility tree, both of its faces', () => {
      const { container } = renderWithSpies(createReshuffle({ card: { value: 0, isSkipBo: true } }));
      const [startFace, endFace] = Array.from(container.querySelectorAll('.animated-card-face'));

      // The face it leaves with is collapsed from mid-flight on, but stays in
      // the DOM: it must not read as the card all the way into the Pioche.
      expect(startFace.querySelector('[aria-label^="Skip-Bo wild card"]')).not.toBeNull();
      expect(startFace.getAttribute('aria-hidden')).toBe('true');
      expect(endFace.getAttribute('aria-hidden')).toBe('true');
      expect(container.querySelector('.animated-card')?.hasAttribute('aria-hidden')).toBe(false);
    });

    it('leaves the face of a card that keeps its side in the accessibility tree', () => {
      const { container } = renderWithSpies(createAnimation(0, { card: { value: 0, isSkipBo: true } }));
      const [face] = Array.from(container.querySelectorAll('.animated-card-face'));

      expect(face.hasAttribute('aria-hidden')).toBe(false);
      expect(face.querySelector('[aria-label^="Skip-Bo wild card"]')).not.toBeNull();
    });
  });

  describe('without the Web Animations API (jsdom)', () => {
    it('marks the flight started and removes it after its duration', () => {
      vi.useFakeTimers();
      const { removeAnimation, markAnimationStarted } = renderWithSpies(createFlip());

      expect(markAnimationStarted).toHaveBeenCalledWith('flipping-card');
      expect(removeAnimation).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(499);
      });
      expect(removeAnimation).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(removeAnimation).toHaveBeenCalledWith('flipping-card');
    });

    it('does not remove a flight that was unmounted first', () => {
      vi.useFakeTimers();
      const { removeAnimation, unmount } = renderWithSpies(createFlip());

      unmount();
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(removeAnimation).not.toHaveBeenCalled();
    });
  });

  describe('with the Web Animations API', () => {
    interface FakeAnimation {
      target: Element;
      keyframes: Keyframe[];
      options: KeyframeAnimationOptions;
      /** As the page sees it; assigning it is what the component does to re-date a piece. */
      startTime: number | null;
      /** How many times the component assigned `startTime`. */
      startTimeWrites: number;
      /** The browser dating the animation (its first frame): not a write by the component. */
      dateByBrowser: (time: number | null) => void;
      cancel: ReturnType<typeof vi.fn>;
      finish: () => void;
      finished: Promise<void>;
      becomeReady: () => void;
      abort: () => void;
      ready: Promise<void>;
    }

    let started: FakeAnimation[];
    let tokens: Record<string, string>;
    /** What the theme computes for the edge window: `none` everywhere but glass. `undefined`: no such property. */
    let edgeWindowClipPath: string | undefined;
    /** What the theme computes for a card's front and its back: `none` everywhere but origami. */
    let cardOutline: { front: string; back: string };
    const prototype = Element.prototype as { animate?: unknown };

    const clipPathOf = (element: Element) => {
      if (element.matches('.animated-card-edge-window')) return edgeWindowClipPath;
      if (element.matches('.card'))
        return element.querySelector(':scope > .back') ? cardOutline.back : cardOutline.front;
      return 'none';
    };

    beforeEach(() => {
      started = [];
      // Not `mockClear()`: that keeps an answer queued by `mockReturnValueOnce`
      // that no call took, and the next test would get it. `mockReset()` also
      // drops the queue and puts the real helper back.
      vi.mocked(flipWindowFor).mockReset();
      tokens = { '--card-width': '70px', '--card-height': '100px', '--card-thickness': '3px' };
      edgeWindowClipPath = 'none';
      cardOutline = { front: 'none', back: 'none' };
      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (element) =>
          ({
            getPropertyValue: (name: string) => tokens[name] ?? '',
            clipPath: clipPathOf(element),
          }) as CSSStyleDeclaration,
      );
      prototype.animate = function (this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
        let finish: () => void = () => undefined;
        let rejectFinished: (reason: unknown) => void = () => undefined;
        const finished = new Promise<void>((resolve, reject) => {
          finish = resolve;
          rejectFinished = reject;
        });
        // A browser marks this promise as handled before rejecting it on cancel.
        finished.catch(() => undefined);
        let becomeReady: () => void = () => undefined;
        let abort: () => void = () => undefined;
        const ready = new Promise<void>((resolve, reject) => {
          becomeReady = resolve;
          abort = () => reject(new DOMException('The user aborted a request.', 'AbortError'));
        });
        let startTime: number | null = null;
        const animation: FakeAnimation = {
          target: this,
          keyframes,
          options,
          get startTime() {
            return startTime;
          },
          set startTime(time: number | null) {
            startTime = time;
            animation.startTimeWrites += 1;
          },
          startTimeWrites: 0,
          dateByBrowser: (time) => {
            startTime = time;
          },
          cancel: vi.fn(() => rejectFinished(new DOMException('The user aborted a request.', 'AbortError'))),
          finish,
          finished,
          becomeReady,
          abort,
          ready,
        };
        started.push(animation);
        return animation;
      };
    });

    afterEach(() => {
      delete prototype.animate;
      vi.restoreAllMocks();
    });

    const startedOn = (selector: string) => started.filter((animation) => animation.target.matches(selector));

    it('travels on the root, pinned at the start pose first', () => {
      const { container } = renderWithSpies(createFlip());
      const root = container.querySelector<HTMLElement>('.animated-card');
      const [travel] = startedOn('.animated-card');

      // Positions are the card centre: 10 - 70/2 and 10 - 100/2.
      expect(root?.style.transform).toBe('translate(-25px, -40px) rotateZ(8deg)');
      expect(travel.keyframes).toEqual([
        { transform: 'translate(-25px, -40px) rotateZ(8deg)' },
        { transform: 'translate(65px, 50px) rotateZ(0deg)' },
      ]);
      expect(travel.options).toEqual({ duration: 500, easing: 'cubic-bezier(0.4, 0.0, 0.2, 1)', fill: 'forwards' });
    });

    it('measures a portaled draw from the hand area it now lives in', () => {
      const { hand, unmountHandArea } = mountHandArea();
      hand.getBoundingClientRect = () => ({ left: 100, top: 300 }) as DOMRect;
      try {
        renderWithSpies(createDraw());
        const [travel] = startedOn('.animated-card');

        // Viewport positions, minus half a card, minus the hand area's corner.
        expect(travel.keyframes).toEqual([
          { transform: 'translate(-125px, -340px) rotateZ(0deg)' },
          { transform: 'translate(-35px, -250px) rotateZ(4deg)' },
        ]);
        // The slab flips exactly as it does in the animation layer.
        expect(started).toHaveLength(7);
        expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(
          buildFaceKeyframes('end', describeSlab(70, 3)),
        );
      } finally {
        unmountHandArea();
      }
    });

    /**
     * Every family of pieces a flipping card is made of, and how many
     * animations each gets when the theme clips the edge window (glass): one
     * edge layer per pixel of thickness. The families are checked one by one,
     * so that none can keep a timing of its own behind the others.
     */
    const pieceFamilies = (edgeLayers: number): [family: string, selector: string, animations: number][] => [
      ['shadow', '.animated-card-shadow', 1],
      ['start face', '.animated-card-face:not(.animated-card-face-end)', 1],
      ['end face', '.animated-card-face-end', 1],
      ['edge layers', '.animated-card-edge', edgeLayers],
      ['edge window', '.animated-card-edge-window', 1],
      ['edge stack', '.animated-card-edge-stack', 1],
    ];

    /** `flight`, when given, names the flight in a failure: some tests time many flights in one go. */
    const expectEveryPieceTimed = (delay: number, duration: number, edgeLayers = 3, flight?: number) => {
      const of = flight === undefined ? '' : `${flight} ms flight, `;
      for (const [family, selector, animations] of pieceFamilies(edgeLayers)) {
        const pieces = startedOn(selector);
        expect(pieces, `${of}${family}`).toHaveLength(animations);
        pieces.forEach((piece, index) => {
          expect(piece.options.delay, `${of}${family} ${index}: delay`).toBe(delay);
          expect(piece.options.duration, `${of}${family} ${index}: duration`).toBe(duration);
          expect(piece.options.easing, `${of}${family} ${index}: easing`).toBe('linear');
        });
      }
      // Nothing else is animated: the travel, two faces, the shadow, the
      // edge window and its stack, and the edge layers.
      expect(started, `${of}animations started`).toHaveLength(6 + edgeLayers);
    };

    /**
     * The four kinds of flight that turn a card over, with the side each
     * leaves with, the side it lands on and the way it turns, restated rather
     * than read from the animation. Their timing must not depend on the kind:
     * an AI discard, an AI play and a Retrait card poured back into the Pioche
     * fly in the animation layer, the human's draw is portaled into the hand.
     * The Retrait card is the one flight that turns face down, and it leaves
     * tilted; it turns the other way (-1), as a draw played backwards.
     */
    const FLIPPING_KINDS: [
      kind: string,
      flight: (duration: number) => CardAnimationData,
      leavesAs: 'front' | 'back',
      landsAs: 'front' | 'back',
      turn: FlipTurn,
    ][] = [
      ['an AI play', (duration) => createFlip({ duration }), 'back', 'front', 1],
      ['an AI discard', (duration) => createFlip({ duration, animationType: 'discard' }), 'back', 'front', 1],
      ['a draw into the hand', (duration) => createDraw({ duration }), 'back', 'front', 1],
      ['a Retrait card poured back into the Pioche', (duration) => createReshuffle({ duration }), 'front', 'back', -1],
    ];

    describe.each(FLIPPING_KINDS)('%s', (_kind, flightOf, leavesAs, landsAs, turn) => {
      let unmountHandArea: () => void;
      beforeEach(() => {
        // Only a draw looks for it; the others ignore it.
        ({ unmountHandArea } = mountHandArea());
        edgeWindowClipPath = 'inset(0px)';
      });
      afterEach(() => unmountHandArea());

      const sideOf = (face: Element | undefined) =>
        face?.querySelector(':scope > .card > .back') ? 'back' : face?.querySelector('.card-number') ? 'front' : 'none';

      it(`leaves as its ${leavesAs}, lands as its ${landsAs}, and keeps a face it is turning away from out of the accessibility tree`, () => {
        renderWithSpies(flightOf(500));
        const root = document.querySelector('.animated-card');
        const [startFace, endFace] = Array.from(root?.querySelectorAll('.animated-card-face') ?? []);

        expect(sideOf(startFace)).toBe(leavesAs);
        expect(sideOf(endFace)).toBe(landsAs);
        expect(endFace.classList.contains('animated-card-face-end')).toBe(true);
        // The face it lands on is not shown before mid-flight; the face it
        // leaves with is not shown after. A back reads as nothing, a front
        // as the card: only a front the card turns away from is hidden.
        expect(endFace.getAttribute('aria-hidden')).toBe('true');
        expect(startFace.getAttribute('aria-hidden')).toBe(leavesAs === 'front' ? 'true' : null);
        // Each face turns by its own keyframes, whatever it shows.
        expect(startedOn('.animated-card-face:not(.animated-card-face-end)')[0].keyframes).toEqual(
          buildFaceKeyframes('start', describeSlab(70, 3, { turn })),
        );
        expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(
          buildFaceKeyframes('end', describeSlab(70, 3, { turn })),
        );
      });

      it(`turns ${turn === 1 ? 'like every card turning face up' : 'the other way, as a draw played backwards'}, with every piece of the slab`, () => {
        // The theme clips the edge window here (see beforeEach), so the window
        // and its stack are animated too and must follow the same turn.
        renderWithSpies(flightOf(500));
        const slab = describeSlab(70, 3, { turn });
        const otherWay = describeSlab(70, 3, { turn: turn === 1 ? -1 : 1 });
        const { window: windowKeyframes, stack: stackKeyframes } = buildEdgeWindowKeyframes(slab);

        expect(startedOn('.animated-card-face:not(.animated-card-face-end)')[0].keyframes).toEqual(
          buildFaceKeyframes('start', slab),
        );
        expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(buildFaceKeyframes('end', slab));
        expect(startedOn('.animated-card-shadow')[0].keyframes).toEqual(buildShadowKeyframes(slab));
        // A draw is portaled into the hand: look for the layers in the whole document.
        const layers = Array.from(document.querySelectorAll('.animated-card-edge'));
        const depthsBackToFront = [...slab.layerDepths].reverse();
        expect(startedOn('.animated-card-edge')).toHaveLength(depthsBackToFront.length);
        startedOn('.animated-card-edge').forEach((animation, index) => {
          expect(animation.target).toBe(layers[index]);
          expect(animation.keyframes).toEqual(buildEdgeLayerKeyframes(depthsBackToFront[index], slab));
        });
        expect(startedOn('.animated-card-edge-window')[0].keyframes).toEqual(windowKeyframes);
        expect(startedOn('.animated-card-edge-stack')[0].keyframes).toEqual(stackKeyframes);
        // The two ways are not the same keyframes: the check above tells them apart.
        expect(buildFaceKeyframes('start', slab)).not.toEqual(buildFaceKeyframes('start', otherWay));
        expect(windowKeyframes).not.toEqual(buildEdgeWindowKeyframes(otherWay).window);
      });

      it('tilts on the root only: no piece of the slab turns in its own plane', () => {
        const flight = flightOf(500);
        renderWithSpies(flight);
        const [travel] = startedOn('.animated-card');

        expect(travel.keyframes.map((keyframe) => keyframe.transform)).toEqual([
          expect.stringMatching(new RegExp(`rotateZ\\(${flight.startAngleDeg ?? 0}deg\\)$`)),
          expect.stringMatching(new RegExp(`rotateZ\\(${flight.endAngleDeg ?? 0}deg\\)$`)),
        ]);
        // So the side of the slab stays on the card's own axis, whatever tilt
        // the card leaves or lands at.
        for (const piece of started.filter((animation) => animation !== travel)) {
          for (const keyframe of piece.keyframes) {
            expect(String(keyframe.transform)).toMatch(/^translateX\(-?[\d.]+px\) scaleX\(-?[\d.]+\)$/);
          }
        }
      });

      it('cuts the side of the slab like the face it leaves with, where the theme cuts its cards', () => {
        // Origami cuts a corner off its cards: top right on the front, top
        // left on the back (the same corner, seen from the other side).
        cardOutline = {
          front: 'polygon(0px 0px, calc(100% - 16px) 0px, 100% 16px, 100% 100%, 0px 100%)',
          back: 'polygon(16px 0px, 100% 0px, 100% 100%, 0px 100%, 0px 16px)',
        };
        renderWithSpies(flightOf(500));
        const layers = Array.from(document.querySelectorAll<HTMLElement>('.animated-card-edge'));

        // The three layers a 3px slab uses take that outline; the rest stay as they are.
        expect(layers.map((layer) => layer.style.clipPath)).toEqual([
          cardOutline[leavesAs],
          cardOutline[leavesAs],
          cardOutline[leavesAs],
          '',
          '',
          '',
        ]);
        // From mid-flip they are mirrored, so the cut moves to where the
        // other face has it, and nothing else about them changes.
        startedOn('.animated-card-edge').forEach((layer) => {
          const scales = layer.keyframes.map((keyframe) =>
            Number(/scaleX\((-?[\d.]+)\)/.exec(String(keyframe.transform))?.[1]),
          );
          // The second of the two keyframes at 0.5 is the first of the second half.
          const turned = layer.keyframes.findIndex(
            (keyframe, index) => keyframe.offset === 0.5 && layer.keyframes[index - 1]?.offset === 0.5,
          );
          expect(turned).toBeGreaterThan(0);
          expect(scales.slice(0, turned).every((scale) => scale > 0)).toBe(true);
          expect(scales.slice(turned).every((scale) => scale < 0)).toBe(true);
        });
      });

      it('leaves the side of the slab uncut where the theme does not cut its cards', () => {
        renderWithSpies(flightOf(500));

        for (const layer of document.querySelectorAll<HTMLElement>('.animated-card-edge')) {
          expect(layer.style.clipPath).toBe('');
        }
      });

      // Every slab a theme has (2, 3 and 4px), and the most edge layers the
      // component mounts, so that no layer slot goes untimed.
      describe.each([2, 3, 4, MAX_SLAB_EDGE_LAYERS])('on a %ipx slab', (thickness) => {
        it.each([
          // F = min(D, max(0.4·D, 240)), centred: delay = (D - F) / 2.
          // The shortest flight: 0.4·300 = 120 → 240; (300 - 240) / 2 = 30.
          { flight: 300, delay: 30, duration: 240 },
          // 0.4·480 = 192 → 240; (480 - 240) / 2 = 120.
          { flight: 480, delay: 120, duration: 240 },
          // Past 500ms, where a minimum of 200ms stopped, the flip is still
          // stretched: 0.4·550 = 220 → 240; (550 - 240) / 2 = 155.
          { flight: 550, delay: 155, duration: 240 },
          // The last whole millisecond under where the rules meet, still
          // stretched: 0.4·599 = 239.6 → 240; (599 - 240) / 2 = 179.5.
          { flight: 599, delay: 179.5, duration: 240 },
          // Where the two rules meet: 0.4·600 = 240; (600 - 240) / 2 = 180.
          { flight: 600, delay: 180, duration: 240 },
          // Just past it, 40 % of the flight: 0.4·640 = 256; (640 - 256) / 2 = 192.
          { flight: 640, delay: 192, duration: 256 },
          // 0.4·700 = 280; (700 - 280) / 2 = 210.
          { flight: 700, delay: 210, duration: 280 },
          // The longest flight: 0.4·800 = 320; (800 - 320) / 2 = 240.
          { flight: 800, delay: 240, duration: 320 },
          // Shorter than the minimum (no flight is, today): all of it is flip.
          { flight: 150, delay: 0, duration: 150 },
        ])(
          'turns every piece of a $flight ms flight in one window: $duration ms, starting $delay ms after take-off',
          ({ flight, delay, duration }) => {
            tokens['--card-thickness'] = `${thickness}px`;
            renderWithSpies(flightOf(flight));

            expectEveryPieceTimed(delay, duration, thickness);
            // …which is what the helper says, and the face changes at mid-flight.
            expect({ delay, duration }).toEqual(flipWindowFor(flight));
            expect(delay + duration / 2).toBe(flight / 2);
            // The travel is not the flip's business: it keeps the whole flight.
            expect(startedOn('.animated-card')[0].options).toEqual({
              duration: flight,
              easing: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
              fill: 'forwards',
            });
          },
        );
      });

      // A piece that worked the window out for itself, with the same formula,
      // would pass every check above. Only an answer that cannot be worked out
      // from the duration tells the helper's answer from a private one, and
      // only on the flights it is tried on: a private copy kept to flights of
      // 556 to 599ms passed this check when it ran at 300, 550 and 640ms. So it
      // runs on every duration a flight can have — `calculateAnimationDuration`
      // gives each flight a whole number of milliseconds from 300 to 800 — in
      // bands of a hundred, and on three it cannot have: shorter than the
      // minimum, longer than any, and not a whole number of milliseconds.
      // The slab is as thick as the component allows, so that every edge
      // layer slot is mounted and checked on every one of those durations.
      const everyWholeMs = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, ms) => from + ms);
      it.each([
        ['300 to 399', everyWholeMs(300, 399)],
        ['400 to 499', everyWholeMs(400, 499)],
        ['500 to 599', everyWholeMs(500, 599)],
        ['600 to 699', everyWholeMs(600, 699)],
        ['700 to 800', everyWholeMs(700, 800)],
        ['150, 900 and 512.5', [150, 900, 512.5]],
      ])(
        'asks once per flight when the flip happens, and gives every piece that one answer: flights of %s ms',
        (_flights, flights) => {
          vi.mocked(flipWindowFor).mockReturnValue({ delay: 7, duration: 11 });
          tokens['--card-thickness'] = `${MAX_SLAB_EDGE_LAYERS}px`;
          for (const flight of flights) {
            vi.mocked(flipWindowFor).mockClear();
            started.length = 0;
            const { unmount } = renderWithSpies(flightOf(flight));

            expect(flipWindowFor, `${flight} ms flight`).toHaveBeenCalledTimes(1);
            expect(flipWindowFor, `${flight} ms flight`).toHaveBeenCalledWith(flight);
            expectEveryPieceTimed(7, 11, MAX_SLAB_EDGE_LAYERS, flight);
            unmount();
          }
        },
      );
    });

    it('holds the faces and the shadow flat outside the window, and lets the edge layers collapse', () => {
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-shadow').map((animation) => animation.options.fill)).toEqual(['both']);
      expect(startedOn('.animated-card-face').map((animation) => animation.options.fill)).toEqual(['both', 'both']);
      expect(startedOn('.animated-card-edge').map((animation) => animation.options.fill)).toEqual([
        'none',
        'none',
        'none',
      ]);
    });

    it('feeds each piece the keyframes of its place in the slab', () => {
      const { container } = renderWithSpies(createFlip());
      const slab = describeSlab(70, 3);

      expect(startedOn('.animated-card-shadow')[0].keyframes).toEqual(buildShadowKeyframes(slab));
      expect(startedOn('.animated-card-face:not(.animated-card-face-end)')[0].keyframes).toEqual(
        buildFaceKeyframes('start', slab),
      );
      expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(buildFaceKeyframes('end', slab));

      // DOM order is paint order: the first layer is the back of the slab.
      const layers = Array.from(container.querySelectorAll('.animated-card-edge'));
      const depthsBackToFront = [...slab.layerDepths].reverse();
      expect(depthsBackToFront).toEqual([-1.5, -0.5, 0.5]);
      startedOn('.animated-card-edge').forEach((animation, index) => {
        expect(animation.target).toBe(layers[index]);
        expect(animation.keyframes).toEqual(buildEdgeLayerKeyframes(depthsBackToFront[index], slab));
      });
    });

    it('reads the card width too: the edge layers are stretched against it, so the slab is solid edge-on', () => {
      tokens = { '--card-width': '46px', '--card-height': '66px', '--card-thickness': '2px' };
      renderWithSpies(createFlip());
      const narrow = describeSlab(46, 2);
      const edgeOn = (animation: FakeAnimation) =>
        animation.keyframes.filter((keyframe) => keyframe.offset === 0.5).map((keyframe) => keyframe.transform);

      expect(startedOn('.animated-card-shadow')[0].keyframes).toEqual(buildShadowKeyframes(narrow));
      expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(buildFaceKeyframes('end', narrow));
      const layers = startedOn('.animated-card-edge');
      expect(layers.map((animation) => animation.keyframes)).toEqual(
        [...narrow.layerDepths].reverse().map((depth) => buildEdgeLayerKeyframes(depth, narrow)),
      );
      // The back of the slab is first in the DOM. Edge-on it is the whole
      // silhouette, 46·cos 89° + 2·sin 89° = 2.8px, in one box — where a
      // sheet as thin as the face (0.8px) one pixel from the next would
      // leave the board showing between them. From the end face on, the
      // same box is drawn mirrored.
      expect(edgeOn(layers[0])).toEqual(['translateX(0px) scaleX(0.0609)', 'translateX(0px) scaleX(-0.0609)']);
      // The layer nearer the face is the half of it on the face's side.
      expect(edgeOn(layers[1])).toEqual([
        'translateX(0.4999px) scaleX(0.0392)',
        'translateX(-0.4999px) scaleX(-0.0392)',
      ]);
    });

    it('reads the thickness token: a thicker slab uses more of the mounted layers', () => {
      tokens['--card-thickness'] = '4px';
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-edge')).toHaveLength(4);
      expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(buildFaceKeyframes('end', describeSlab(70, 4)));
    });

    it.each([
      ['2px', 2],
      ['3px', 3],
      ['4px', 4],
      [`${MAX_SLAB_EDGE_LAYERS}px`, MAX_SLAB_EDGE_LAYERS],
      ['no', 0],
    ])('takes the edge slots a %s slab does not use out of the layout', (thickness, used) => {
      if (used === 0) delete tokens['--card-thickness'];
      else tokens['--card-thickness'] = thickness;
      renderWithSpies(createFlip());
      const slots = Array.from(document.querySelectorAll<HTMLElement>('.animated-card-edge'));

      // Collapsed by their base style, the slots it does not use were still
      // composited; with no box they cost nothing. The ones it uses are laid
      // out and animated.
      expect(slots).toHaveLength(MAX_SLAB_EDGE_LAYERS);
      expect(slots.map((slot) => slot.style.display)).toEqual(slots.map((_, slot) => (slot < used ? '' : 'none')));
      expect(startedOn('.animated-card-edge').map((animation) => animation.target)).toEqual(slots.slice(0, used));
    });

    it('still flips, as a sheet with no side, when the thickness token is missing', () => {
      delete tokens['--card-thickness'];
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-edge')).toHaveLength(0);
      expect(startedOn('.animated-card-face')).toHaveLength(2);
      expect(startedOn('.animated-card-face-end')[0].keyframes).toEqual(buildFaceKeyframes('end', describeSlab(70, 0)));
    });

    it('leaves the edge window alone when the theme does not clip it', () => {
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-edge-window, .animated-card-edge-stack')).toHaveLength(0);
    });

    it('leaves the edge window alone where computed styles have no clip-path at all', () => {
      edgeWindowClipPath = undefined;
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-edge-window, .animated-card-edge-stack')).toHaveLength(0);
      expect(started).toHaveLength(7);
    });

    it('slides the edge window along the visible face when the theme clips it', () => {
      edgeWindowClipPath = 'inset(0px)';
      renderWithSpies(createFlip());
      const slab = describeSlab(70, 3);
      const expected = buildEdgeWindowKeyframes(slab);
      const [windowAnimation] = startedOn('.animated-card-edge-window');
      const [stackAnimation] = startedOn('.animated-card-edge-stack');

      expect(windowAnimation.keyframes).toEqual(expected.window);
      expect(stackAnimation.keyframes).toEqual(expected.stack);
      // A 500ms flight: 0.4·500 = 200, stretched to 240; (500 - 240) / 2 = 130.
      for (const animation of [windowAnimation, stackAnimation]) {
        expect(animation.options).toEqual({ delay: 130, duration: 240, easing: 'linear', fill: 'none' });
      }
      // The layers themselves are animated exactly as without the clip.
      expect(startedOn('.animated-card-edge').map((animation) => animation.keyframes)).toEqual(
        [...slab.layerDepths].reverse().map((depth) => buildEdgeLayerKeyframes(depth, slab)),
      );
      expect(started).toHaveLength(9);
    });

    it('has no window to slide for a slab with no side', () => {
      edgeWindowClipPath = 'inset(0px)';
      delete tokens['--card-thickness'];
      renderWithSpies(createFlip());

      expect(startedOn('.animated-card-edge-window, .animated-card-edge-stack')).toHaveLength(0);
    });

    describe('start times', () => {
      const settle = () => act(async () => Promise.resolve());

      it('lets the browser date the flight: nothing is started in the past', () => {
        renderWithSpies(createFlip());

        expect(started).toHaveLength(7);
        for (const animation of started) {
          expect(animation.startTime).toBeNull();
          expect(animation.startTimeWrites).toBe(0);
        }
      });

      it('leaves every piece alone when the browser dated them all like the travel', async () => {
        renderWithSpies(createFlip());
        for (const animation of started) animation.dateByBrowser(5016.7);

        started[0].becomeReady();
        await settle();

        expect(started.map((animation) => animation.startTime)).toEqual(Array.from({ length: 7 }, () => 5016.7));
        expect(started.map((animation) => animation.startTimeWrites)).toEqual(Array.from({ length: 7 }, () => 0));
      });

      it("puts a piece the browser dated differently on the travel's clock, so the flip cannot drift", async () => {
        renderWithSpies(createFlip());
        const [travel, shadow, startFace, endFace, ...layers] = started;
        for (const animation of started) animation.dateByBrowser(5016.7);
        endFace.dateByBrowser(5033.4); // one frame late
        layers[1].dateByBrowser(null); // still pending

        travel.becomeReady();
        await settle();

        expect(started.map((animation) => animation.startTime)).toEqual(Array.from({ length: 7 }, () => 5016.7));
        expect(endFace.startTimeWrites).toBe(1);
        expect(layers[1].startTimeWrites).toBe(1);
        for (const untouched of [travel, shadow, startFace, layers[0], layers[2]]) {
          expect(untouched.startTimeWrites).toBe(0);
        }
      });

      it('covers the edge window and its stack as well', async () => {
        edgeWindowClipPath = 'inset(0px)';
        renderWithSpies(createFlip());
        started[0].dateByBrowser(5016.7);

        started[0].becomeReady();
        await settle();

        expect(started).toHaveLength(9);
        expect(started.map((animation) => animation.startTime)).toEqual(Array.from({ length: 9 }, () => 5016.7));
      });

      it('does nothing when the travel was cancelled before it was dated', async () => {
        const { unmount } = renderWithSpies(createFlip());
        for (const animation of started.slice(1)) animation.dateByBrowser(5016.7);

        unmount();
        started[0].abort();
        await settle();

        for (const animation of started) expect(animation.startTimeWrites).toBe(0);
      });

      it('does nothing when the travel is ready but has lost its start time', async () => {
        renderWithSpies(createFlip());
        for (const animation of started.slice(1)) animation.dateByBrowser(5016.7);

        started[0].becomeReady();
        await settle();

        for (const animation of started) expect(animation.startTimeWrites).toBe(0);
      });
    });

    it('starts nothing but the travel for a flight that keeps its side', async () => {
      renderWithSpies(createAnimation(0));

      expect(started).toHaveLength(1);
      expect(started[0].target.matches('.animated-card')).toBe(true);
      expect(started[0].options).toEqual({ duration: 300, easing: 'cubic-bezier(0.4, 0.0, 0.2, 1)', fill: 'forwards' });
      // It has no flip, so nobody asks when the flip happens.
      expect(flipWindowFor).not.toHaveBeenCalled();
      // Untouched: such a flight behaves exactly as it did before the slab.
      started[0].dateByBrowser(5016.7);
      started[0].becomeReady();
      await act(async () => Promise.resolve());
      expect(started[0].startTimeWrites).toBe(0);
    });

    it('removes the flight when the travel finishes, not when the flip does', async () => {
      const { removeAnimation } = renderWithSpies(createFlip());
      const [travel] = startedOn('.animated-card');

      await act(async () => {
        startedOn('.animated-card-face-end')[0].finish();
        await Promise.resolve();
      });
      expect(removeAnimation).not.toHaveBeenCalled();

      await act(async () => {
        travel.finish();
        await Promise.resolve();
      });
      expect(removeAnimation).toHaveBeenCalledWith('flipping-card');
    });

    it('cancels everything it started when the card unmounts', () => {
      const { unmount } = renderWithSpies(createFlip());

      unmount();

      expect(started).toHaveLength(7);
      for (const animation of started) {
        expect(animation.cancel).toHaveBeenCalledTimes(1);
      }
    });

    it('survives StrictMode running its effects twice, as the dev server and the e2e suite do', async () => {
      const removeAnimation = vi.fn();
      const value = { removeAnimation, markAnimationStarted: vi.fn() } as unknown as AnimationContextType;
      render(
        <StrictMode>
          <CardAnimationContext.Provider value={value}>
            <AnimatedCard animation={createFlip()} />
          </CardAnimationContext.Provider>
        </StrictMode>,
      );

      // Effect, cleanup, effect: the same seven pieces are animated twice…
      expect(started).toHaveLength(14);
      const firstRun = started.slice(0, 7);
      const secondRun = started.slice(7);
      expect(secondRun.map((animation) => animation.target)).toEqual(firstRun.map((animation) => animation.target));
      // …the first batch is cancelled, once each, and the second one is live.
      for (const animation of firstRun) expect(animation.cancel).toHaveBeenCalledTimes(1);
      for (const animation of secondRun) expect(animation.cancel).not.toHaveBeenCalled();

      // The cancelled travel rejects its `finished`; that must not take the flight away.
      await act(async () => Promise.resolve());
      expect(removeAnimation).not.toHaveBeenCalled();

      // Removal follows the travel that is actually running.
      await act(async () => {
        secondRun[0].finish();
        await Promise.resolve();
      });
      expect(removeAnimation).toHaveBeenCalledTimes(1);
      expect(removeAnimation).toHaveBeenCalledWith('flipping-card');
    });

    it('does not restart when the context swaps in the started animation object', () => {
      const animation = createFlip();
      const value = { removeAnimation: vi.fn(), markAnimationStarted: vi.fn() } as unknown as AnimationContextType;
      const { rerender } = render(
        <CardAnimationContext.Provider value={value}>
          <AnimatedCard animation={animation} />
        </CardAnimationContext.Provider>,
      );

      rerender(
        <CardAnimationContext.Provider value={value}>
          <AnimatedCard animation={{ ...animation, hasStarted: true }} />
        </CardAnimationContext.Provider>,
      );

      expect(started).toHaveLength(7);
      expect(started.every((entry) => entry.cancel.mock.calls.length === 0)).toBe(true);
    });
  });
});
