import { prefersReducedMotion } from '@/services/reshuffleAnimationService';

/**
 * Pass-and-play handoff: the hand of the player who just finished turns face
 * down, then every seat's area flies to its place around the next player.
 *
 * Both animate the areas themselves (WAAPI, on the individual `translate` and
 * `scale` properties so they compose with the themes' own `transform`), unlike
 * card flights, which draw a card of their own.
 */

/**
 * The whole turn-over, both halves. The machine's gate holds the board still at
 * least this long. No longer than the shortest card flight
 * (`calculateAnimationDuration`): a discard chained onto a play joins the gate
 * already running, which then waits for the discard's flight only.
 */
export const HAND_TURN_DOWN_MS = 300;
const BOARD_FLIGHT_MS = 800;
const REDUCED_MOTION_FADE_MS = 250;

/** How far areas shrink mid-flight, and how far they swerve, as a share of their width, to pass each other.
 *  The swerve stays inside the room the shrinking frees, so a full-width area never leaves the screen. */
const FLIGHT_SHRINK = 0.12;
const FLIGHT_SWERVE = 0.05;
/** Keyframes the curved path is sampled at. */
const FLIGHT_STEPS = 12;

export interface HandoffAnimation {
  /** Resolves when the animation has run; never settles once cancelled. */
  finished: Promise<void>;
  cancel: () => void;
}

const track = (animations: Animation[]): HandoffAnimation => ({
  finished: new Promise((resolve) => {
    void Promise.all(animations.map((animation) => animation.finished)).then(
      () => resolve(),
      () => undefined,
    );
  }),
  cancel: () => animations.forEach((animation) => animation.cancel()),
});

// jsdom has no WAAPI: nothing plays and the handoff completes at once.
const animate = (elements: HTMLElement[], keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation[] =>
  elements.flatMap((element) => (typeof element.animate === 'function' ? [element.animate(keyframes, options)] : []));

/** One half of the turn-over: `away` leaves the cards edge-on, where their side can be swapped unseen. */
export const animateHandTurn = (hand: HTMLElement | null, half: 'away' | 'back'): HandoffAnimation => {
  if (!hand || prefersReducedMotion()) return track([]);

  const cards = Array.from(hand.querySelectorAll<HTMLElement>('.card'));
  const [from, to] = half === 'away' ? ['1 1', '0 1'] : ['0 1', '1 1'];
  return track(
    animate(cards, [{ scale: from }, { scale: to }], {
      duration: HAND_TURN_DOWN_MS / 2,
      easing: half === 'away' ? 'ease-in' : 'ease-out',
      fill: half === 'away' ? 'forwards' : 'none',
    }),
  );
};

/**
 * Fly every seat's area in from where the board drew that seat before it
 * turned. The seats have already moved in the DOM; places on the board have
 * not, so a seat's old place is measured on the area that now fills it.
 *
 * `shift` is the index the previous viewer is drawn at now (they were at 0).
 */
export const animateBoardTurn = (shift: number, seatCount: number): HandoffAnimation => {
  const areas = Array.from({ length: seatCount }, (_, index) =>
    document.querySelector<HTMLElement>(`.player-area[data-player-index="${index}"]`),
  );
  const present = areas.filter((area) => area !== null);

  if (prefersReducedMotion()) {
    return track(animate(present, [{ opacity: 0 }, { opacity: 1 }], { duration: REDUCED_MOTION_FADE_MS }));
  }

  const places = areas.map((area) => area?.getBoundingClientRect());
  return track(
    areas.flatMap((area, index) => {
      const to = places[index];
      const from = places[(index - shift + seatCount) % seatCount];
      if (!area || !from?.width || !from.height || !to?.width || !to.height) return [];

      const x = from.left + from.width / 2 - (to.left + to.width / 2);
      const y = from.top + from.height / 2 - (to.top + to.height / 2);
      // Places differ in shape at a table of 3 or 4: start at the largest size that fits the old one.
      const scale = Math.min(from.width / to.width, from.height / to.height);
      const swerve = Math.min(from.width, to.width) * FLIGHT_SWERVE * Math.sign(y);

      return animate(
        [area],
        Array.from({ length: FLIGHT_STEPS + 1 }, (_, step) => {
          const progress = step / FLIGHT_STEPS;
          const arc = Math.sin(Math.PI * progress);
          return {
            translate: `${x * (1 - progress) + swerve * arc}px ${y * (1 - progress)}px`,
            scale: `${(scale + (1 - scale) * progress) * (1 - FLIGHT_SHRINK * arc)}`,
          };
        }),
        { duration: BOARD_FLIGHT_MS, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
      );
    }),
  );
};
