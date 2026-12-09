import { describe, expect, it } from 'vitest';
import {
  DOUBLE_SURGE_MID_SPEED,
  EDGE_WINDOW_OVERLAP,
  FLIP_KEYFRAME_SAMPLES,
  FLIP_MAX_EDGE_ON_DEG,
  FLIP_MIN_DURATION_MS,
  FLIP_WINDOW_FRACTION,
  HIDDEN_PIECE_TRANSFORM,
  MAX_SLAB_EDGE_LAYERS,
  buildEdgeLayerKeyframes,
  buildEdgeWindowKeyframes,
  buildFaceKeyframes,
  buildShadowKeyframes,
  describeSlab,
  doubleSurge,
  edgeLayerTransform,
  edgeWindowOffset,
  flipAngleAt,
  flipPoseAt,
  flipTurnFor,
  flipWindowFor,
  pieceTransform,
  sampleFlip,
  slabLayerDepths,
  slabSilhouetteWidth,
} from '@/utils/cardFlip';
import type { FlipKeyframe, FlipTurn, FlipWindow } from '@/utils/cardFlip';

const PIECE_TRANSFORM = /^translateX\((-?\d+(?:\.\d+)?)px\) scaleX\((-?\d+(?:\.\d+)?)\)$/;

const parse = (transform: string) => {
  const match = PIECE_TRANSFORM.exec(transform);
  if (!match) throw new Error(`Not a "translateX(..px) scaleX(..)" list: ${transform}`);
  return { translateX: Number(match[1]), scaleX: Number(match[2]) };
};

/**
 * Left and right edge of a piece, in px from the card centre. A mirrored
 * piece (a negative scale: the edge layers while the end face shows) covers
 * the same box as an upright one.
 */
const edgesOf = (transform: string, cardWidth: number) => {
  const { translateX, scaleX } = parse(transform);
  const halfWidth = (cardWidth / 2) * Math.abs(scaleX);
  return { left: translateX - halfWidth, right: translateX + halfWidth };
};

/**
 * What the browser shows at `progress`: linear interpolation between the two
 * neighbouring keyframes, per function. At the duplicated 0.5 offset the first
 * keyframe closes the first half and the second one opens the second half.
 */
const interpolate = (keyframes: FlipKeyframe[], progress: number) => {
  let index = 0;
  while (index < keyframes.length - 2 && keyframes[index + 1].offset <= progress) index++;
  const from = keyframes[index];
  const to = keyframes[index + 1];
  const span = to.offset - from.offset;
  const ratio = span === 0 ? 0 : (progress - from.offset) / span;
  const a = parse(from.transform);
  const b = parse(to.transform);
  return {
    translateX: a.translateX + (b.translateX - a.translateX) * ratio,
    scaleX: a.scaleX + (b.scaleX - a.scaleX) * ratio,
  };
};

/** Transforms are printed to four decimals: on a 70px card an edge can be 0.005px off. */
const ROUNDING = 0.01;

const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);

/**
 * Where the solid between `depth` and the face (at `+t/2`) really is when the
 * slab is turned by `phiDeg`: the two sheets that bound it, and everything
 * between them. Worked out here from the sheets, not from the builder.
 */
const exactLayer = (depth: number, thickness: number, phiDeg: number, cardWidth: number) => {
  const sheet = (z: number) => ({
    left: z * sin(phiDeg) - (cardWidth / 2) * cos(phiDeg),
    right: z * sin(phiDeg) + (cardWidth / 2) * cos(phiDeg),
  });
  const [back, front] = [sheet(depth), sheet(thickness / 2)];
  return { left: Math.min(back.left, front.left), right: Math.max(back.right, front.right) };
};

/**
 * How far straight lines between keyframes stray from the exact pose over the
 * whole flip, read two ways:
 * - `edge`: the largest distance between an edge of any slab piece and where
 *   that edge should be;
 * - `width`: the largest error on the width of any piece. The two edges of a
 *   piece stray in opposite directions, so this is about twice `edge`. The
 *   back layer is the whole silhouette, so it is the error on the silhouette
 *   too.
 *
 * Without `mid` it measures the keyframes the component really uses, the
 * flight shadow's included; with one, the same sampling of the curve at that
 * mid speed. `turn` is the way the card turns over (every angle negated for
 * a card turning face down).
 */
const worstSamplingError = (steps: number, cardWidth: number, thickness: number, mid?: number, turn: FlipTurn = 1) => {
  const slab = describeSlab(cardWidth, thickness, { turn });
  // A layer that starts at the face's own depth is the face.
  const depths = [thickness / 2, ...slab.layerDepths];
  const tracks = depths.map((depth) =>
    mid === undefined
      ? buildEdgeLayerKeyframes(depth, slab, steps)
      : sampleFlip(steps, mid, turn).map(({ offset, face, phiDeg }) => ({
          offset,
          transform: edgeLayerTransform(depth, slab, phiDeg, face),
        })),
  );
  const shadowTrack = mid === undefined ? buildShadowKeyframes(slab, steps) : null;
  let edge = 0;
  let width = 0;
  for (let i = 0; i <= 4000; i++) {
    const progress = i / 4000;
    if (progress === 0.5) continue; // the instantaneous jump has no single pose
    const phiDeg = turn * flipPoseAt(progress, mid).phiDeg;
    depths.forEach((depth, layer) => {
      const interpolated = interpolate(tracks[layer], progress);
      const translateX = interpolated.translateX;
      // A mirrored layer (the second half) covers the same box. The sign
      // only changes at 0.5, between two keyframes at the same offset, so
      // it never takes part in an interpolation.
      const scaleX = Math.abs(interpolated.scaleX);
      const exact = exactLayer(depth, thickness, phiDeg, cardWidth);
      edge = Math.max(
        edge,
        Math.abs(translateX - (cardWidth / 2) * scaleX - exact.left),
        Math.abs(translateX + (cardWidth / 2) * scaleX - exact.right),
      );
      width = Math.max(width, Math.abs(cardWidth * scaleX - (exact.right - exact.left)));
    });
    if (shadowTrack) {
      const silhouette = cardWidth * Math.abs(cos(phiDeg)) + thickness * Math.abs(sin(phiDeg));
      width = Math.max(width, Math.abs(cardWidth * interpolate(shadowTrack, progress).scaleX - silhouette));
    }
  }
  return { edge, width };
};

/**
 * How fast the curve turns at `t`, as a multiple of its mean speed. The curve
 * goes from 0 to 1 while t goes from 0 to 1, so its mean speed is 1 and the
 * slope is that multiple.
 */
const speedAt = (t: number, mid?: number) => (doubleSurge(t + 1e-5, mid) - doubleSurge(t - 1e-5, mid)) / 2e-5;

/** Where the curve turns fastest between `from` and `to`, to 1/10000 of the flip. */
const fastestBetween = (from: number, to: number) => {
  let fastest = from;
  for (let t = from; t <= to; t += 1e-4) {
    if (speedAt(t) > speedAt(fastest)) fastest = t;
  }
  return fastest;
};

const neverGoesBackwards = (mid: number) => {
  for (let i = 1; i <= 2000; i++) {
    if (doubleSurge(i / 2000, mid) <= doubleSurge((i - 1) / 2000, mid)) return false;
  }
  return true;
};

describe('flip tempo', () => {
  it('exposes the owner-decided constants', () => {
    // Half the mean speed while the card is edge-on: slow enough for its
    // thickness to be seen, and not a stop.
    expect(DOUBLE_SURGE_MID_SPEED).toBe(0.5);
    // The flip is 40 % of the flight, and at least 240ms of it.
    expect(FLIP_WINDOW_FRACTION).toBe(0.4);
    expect(FLIP_MIN_DURATION_MS).toBe(240);
    expect(FLIP_MAX_EDGE_ON_DEG).toBe(89);
    expect(FLIP_KEYFRAME_SAMPLES % 2).toBe(0);
  });

  it('runs from 0 to 1', () => {
    expect(doubleSurge(0)).toBe(0);
    expect(doubleSurge(1)).toBeCloseTo(1, 12);
  });

  it('has the shape the owner chose, not merely its end points', () => {
    // t - b·sin(2πt)/(2π) - (1 - b)·sin(4πt)/(4π), with b = 0.5 / 2 = 0.25,
    // 1/(2π) = 0.159155 and 1/(4π) = 0.079577.
    //
    // t = 1/8: sin(π/4) = 0.707107, sin(π/2) = 1.
    //   0.125 - 0.25·0.707107·0.159155 - 0.75·1·0.079577
    //   = 0.125 - 0.028135 - 0.059683 = 0.037182
    expect(doubleSurge(0.125)).toBeCloseTo(0.037182, 5);
    // t = 1/4: sin(π/2) = 1, sin(π) = 0 — the second term is at a zero.
    //   0.25 - 0.25·0.159155 = 0.25 - 0.039789 = 0.210211
    expect(doubleSurge(0.25)).toBeCloseTo(0.210211, 5);
    // t = 3/8: sin(3π/4) = 0.707107, sin(3π/2) = -1.
    //   0.375 - 0.028135 + 0.059683 = 0.406548
    expect(doubleSurge(0.375)).toBeCloseTo(0.406548, 5);
    // t = 1/2: sin(π) = sin(2π) = 0.
    expect(doubleSurge(0.5)).toBeCloseTo(0.5, 12);
    // …and the mirror image on the way out: 1 - 0.406548, 1 - 0.210211, 1 - 0.037182.
    expect(doubleSurge(0.625)).toBeCloseTo(0.593452, 5);
    expect(doubleSurge(0.75)).toBeCloseTo(0.789789, 5);
    expect(doubleSurge(0.875)).toBeCloseTo(0.962818, 5);
  });

  it('takes its mid speed from the named constant', () => {
    // At t = 1/4 only the first term is left: 0.25 - (mid / 2)/(2π).
    expect(doubleSurge(0.25)).toBeCloseTo(0.25 - DOUBLE_SURGE_MID_SPEED / (4 * Math.PI), 12);
    expect(doubleSurge(0.25, 1)).toBeCloseTo(0.25 - 1 / (4 * Math.PI), 12);
    expect(doubleSurge(0.25, 0)).toBeCloseTo(0.25, 12);
  });

  it('turns at the mid speed, as a multiple of its mean speed, when the card is edge-on', () => {
    // Speed is b·(1 - cos 2πt) + (1 - b)·(1 - cos 4πt). At t = 1/2 the second
    // term vanishes and the first is 2b = mid.
    expect(speedAt(0.5)).toBeCloseTo(DOUBLE_SURGE_MID_SPEED, 6);
    expect(speedAt(0.5, 0)).toBeCloseTo(0, 6);
    expect(speedAt(0.5, 1.3)).toBeCloseTo(1.3, 6);
    expect(speedAt(0.5, 2)).toBeCloseTo(2, 6);
  });

  it('surges once in each half, faster than it turns in the middle', () => {
    // The speed peaks where cos 2πt = -b / (4·(1 - b)) = -1/12:
    // t = acos(-1/12) / 2π = 0.26328, and its mirror image 0.73672.
    const first = fastestBetween(0, 0.5);
    const second = fastestBetween(0.5, 1);
    expect(first).toBeCloseTo(0.2633, 3);
    expect(second).toBeCloseTo(0.7367, 3);
    // There, with cos 4πt = 2·(1/12)² - 1 = -0.986111:
    //   0.25·(1 + 0.083333) + 0.75·(1 + 0.986111) = 0.270833 + 1.489583 = 1.760417
    expect(speedAt(first)).toBeCloseTo(1.7604, 3);
    expect(speedAt(second)).toBeCloseTo(1.7604, 3);
    expect(speedAt(first)).toBeGreaterThan(3 * speedAt(0.5));
  });

  it('slows down between the surges without ever stopping there', () => {
    // The middle is the slowest instant between the two peaks…
    for (let t = 0.2633; t <= 0.7367; t += 0.001) {
      expect(speedAt(t)).toBeGreaterThanOrEqual(speedAt(0.5) - 1e-9);
    }
    // …and the card still turns at half its mean speed there.
    expect(speedAt(0.5)).toBeGreaterThan(0.49);
  });

  it('starts and lands softly: no speed at either end', () => {
    expect((doubleSurge(1e-4) - doubleSurge(0)) / 1e-4).toBeLessThan(1e-6);
    expect((doubleSurge(1) - doubleSurge(1 - 1e-4)) / 1e-4).toBeLessThan(1e-6);
    expect(speedAt(0.02)).toBeLessThan(0.1);
    expect(speedAt(0.98)).toBeLessThan(0.1);
  });

  it('never goes backwards, wherever the mid speed is set between a full stop and no slowdown', () => {
    for (const mid of [0, DOUBLE_SURGE_MID_SPEED, 1, 2]) {
      expect(neverGoesBackwards(mid)).toBe(true);
    }
    // Below a full stop the card would turn back while it is edge-on.
    expect(neverGoesBackwards(-0.5)).toBe(false);
  });

  it('keeps the card on its edge long enough for the thickness to be seen', () => {
    // Share of the flip during which the face is narrower than 15 % of the
    // card (|cos θ| < 0.15, i.e. θ within 8.6° of edge-on). At half the mean
    // speed those 17.3° take about 17.3 / 180 / 0.5 = 19 % of the flip; the
    // card is already speeding up at the ends of that stretch, hence a
    // little less. Turning at its mean speed it would spend 9.6 % there.
    let narrow = 0;
    for (let i = 0; i < 10000; i++) {
      if (Math.abs(cos(180 * doubleSurge((i + 0.5) / 10000))) < 0.15) narrow++;
    }
    expect(narrow / 10000).toBeCloseTo(0.158, 2);
  });

  it('is symmetric around the edge-on instant', () => {
    for (const mid of [undefined, 0, 1.3, 2]) {
      for (const t of [0.05, 0.2, 0.37, 0.49]) {
        expect(doubleSurge(1 - t, mid)).toBeCloseTo(1 - doubleSurge(t, mid), 12);
      }
    }
  });
});

describe('flipWindowFor', () => {
  /** Flight durations the app produces (300 to 800ms, whole milliseconds), and well beyond on both sides. */
  const everyDuration = () => {
    const durations: number[] = [];
    for (let duration = 1; duration <= 2000; duration++) durations.push(duration);
    // Not every flight is a whole number of milliseconds.
    durations.push(0.5, 239.9, 240.1, 499.99, 500.01, 529.2, 586.8, 599.99, 600.01);
    return durations;
  };

  it('stretches the flip of a short flight to the minimum, and starts it earlier to keep it centred', () => {
    // F = min(D, max(0.4·D, 240)); delay = (D - F) / 2.
    //
    // D = 300: 0.4·300 = 120, under 240 → F = 240; delay = (300 - 240) / 2 = 30.
    //   The flip runs from 30ms to 270ms: 10 % to 90 % of the flight.
    expect(flipWindowFor(300)).toEqual({ delay: 30, duration: 240 });
    // D = 400: 0.4·400 = 160, under 240 → F = 240; delay = (400 - 240) / 2 = 80.
    expect(flipWindowFor(400)).toEqual({ delay: 80, duration: 240 });
    // D = 500, where a minimum of 200ms stopped: 0.4·500 = 200, still under
    //   240 → F = 240; delay = (500 - 240) / 2 = 130, not 0.3·500 = 150.
    expect(flipWindowFor(500)).toEqual({ delay: 130, duration: 240 });
    // D = 501: 0.4·501 = 200.4, under 240 → F = 240; delay = 261 / 2 = 130.5.
    expect(flipWindowFor(501)).toEqual({ delay: 130.5, duration: 240 });
    // D = 599: 0.4·599 = 239.6, still under 240 → F = 240; delay = 359 / 2 = 179.5.
    expect(flipWindowFor(599)).toEqual({ delay: 179.5, duration: 240 });
  });

  it('leaves flights of 600ms and more at 40 % of the flight, from 30 % to 70 %', () => {
    // D = 600: 0.4·600 = 240, the minimum exactly → F = 240; delay = 360 / 2 = 180 = 0.3·600.
    expect(flipWindowFor(600)).toEqual({ delay: 180, duration: 240 });
    // D = 601: 0.4·601 = 240.4, above 240 → F = 240.4; delay = (601 - 240.4) / 2 = 180.3 = 0.3·601.
    expect(flipWindowFor(601).duration).toBeCloseTo(240.4, 9);
    expect(flipWindowFor(601).delay).toBeCloseTo(180.3, 9);
    // D = 800: 0.4·800 = 320 → F = 320; delay = (800 - 320) / 2 = 240 = 0.3·800.
    expect(flipWindowFor(800)).toEqual({ delay: 240, duration: 320 });
    for (const duration of [600, 600.01, 601, 655, 800, 2000]) {
      expect(flipWindowFor(duration).delay).toBeCloseTo(0.3 * duration, 9);
      expect(flipWindowFor(duration).duration).toBeCloseTo(0.4 * duration, 9);
    }
    // …and no shorter flight is: its flip is longer than 40 % and starts earlier.
    for (const duration of [300, 500, 529.2, 586.8, 599, 599.99]) {
      expect(flipWindowFor(duration).duration).toBeGreaterThan(0.4 * duration);
      expect(flipWindowFor(duration).delay).toBeLessThan(0.3 * duration);
    }
  });

  it('uses the named constants', () => {
    // Below the meeting point the flip is the minimum itself; above it, the share.
    expect(flipWindowFor(300).duration).toBe(FLIP_MIN_DURATION_MS);
    expect(flipWindowFor(599).duration).toBe(FLIP_MIN_DURATION_MS);
    expect(flipWindowFor(800).duration).toBe(FLIP_WINDOW_FRACTION * 800);
    // The two rules meet where 0.4·D = 240.
    expect(FLIP_MIN_DURATION_MS / FLIP_WINDOW_FRACTION).toBe(600);
  });

  it('is all flip when the flight is shorter than the minimum', () => {
    // D = 240: max(96, 240) = 240 = D → F = 240, delay 0.
    expect(flipWindowFor(240)).toEqual({ delay: 0, duration: 240 });
    // D = 200: max(80, 240) = 240, more than the flight → F = 200, delay 0.
    expect(flipWindowFor(200)).toEqual({ delay: 0, duration: 200 });
    expect(flipWindowFor(150)).toEqual({ delay: 0, duration: 150 });
    expect(flipWindowFor(1)).toEqual({ delay: 0, duration: 1 });
  });

  it('has no flip at all for a duration that is not a positive, finite number', () => {
    // Nothing to centre a flip on. Zeros, never NaN or Infinity: `animate()`
    // throws on those, and with a zero duration the pieces jump straight to
    // the pose they land in.
    for (const duration of [0, -0, -1, -300, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(flipWindowFor(duration)).toEqual({ delay: 0, duration: 0 });
    }
  });

  it('is centred on the flight whatever its duration: the face changes at D / 2', () => {
    for (const duration of everyDuration()) {
      const { delay, duration: flip } = flipWindowFor(duration);
      // The card is edge-on half-way through the flip (see `flipAngleAt`).
      expect(delay + flip / 2).toBeCloseTo(duration / 2, 9);
      // …and as much flight is left after the flip as there was before it.
      expect(duration - (delay + flip)).toBeCloseTo(delay, 9);
    }
  });

  it('never lasts longer than the flight, never starts before it and never ends after it', () => {
    for (const duration of everyDuration()) {
      const { delay, duration: flip } = flipWindowFor(duration);
      expect(flip).toBeLessThanOrEqual(duration);
      expect(flip).toBeGreaterThan(0);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay + flip).toBeLessThanOrEqual(duration + 1e-9);
    }
  });

  it('never lasts less than the minimum unless the flight itself does', () => {
    for (const duration of everyDuration()) {
      expect(flipWindowFor(duration).duration).toBeGreaterThanOrEqual(Math.min(duration, FLIP_MIN_DURATION_MS));
    }
  });

  it('has no jump where the two rules meet, at 600ms, nor anywhere else', () => {
    // Either side of 600ms, a hundredth of a millisecond away:
    //   599.99 → F = 240 (the minimum),     delay = 359.99 / 2 = 179.995;
    //   600.01 → F = 0.4·600.01 = 240.004,  delay = 360.006 / 2 = 180.003.
    // Two flights 0.02ms apart flip 0.004ms and start 0.008ms apart.
    const [below, above] = [flipWindowFor(599.99), flipWindowFor(600.01)];
    expect(above.duration - below.duration).toBeCloseTo(0.004, 6);
    expect(above.delay - below.delay).toBeCloseTo(0.008, 6);
    // …and exactly at 600ms both rules give the same flip.
    expect(Math.max(FLIP_WINDOW_FRACTION * 600, FLIP_MIN_DURATION_MS)).toBe(FLIP_WINDOW_FRACTION * 600);
    expect(FLIP_WINDOW_FRACTION * 600).toBe(FLIP_MIN_DURATION_MS);
    // At 500ms, where a minimum of 200ms met the share, nothing happens any
    // more: both sides keep the 240ms flip and start 0.01ms apart.
    const [before500, after500] = [flipWindowFor(499.99), flipWindowFor(500.01)];
    expect(after500.duration).toBe(before500.duration);
    expect(after500.delay - before500.delay).toBeCloseTo(0.01, 6);
    // A flight one millisecond longer never flips for a shorter time, nor
    // more than a millisecond longer; its flip never starts earlier, nor more
    // than half a millisecond later.
    for (let duration = 1; duration < 2000; duration++) {
      const [shorter, longer] = [flipWindowFor(duration), flipWindowFor(duration + 1)];
      expect(longer.duration - shorter.duration).toBeGreaterThanOrEqual(0);
      expect(longer.duration - shorter.duration).toBeLessThanOrEqual(1 + 1e-9);
      expect(longer.delay - shorter.delay).toBeGreaterThanOrEqual(0);
      expect(longer.delay - shorter.delay).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  });

  describe('as a 60 Hz screen shows it', () => {
    // A flight is dated on a frame, so a 60 Hz screen shows it k · 16.7ms
    // after take-off in its k-th frame, every time: the frames that fall in
    // the flip are decided by the duration, not by chance. `phase` moves
    // the first frame later, for a screen whose frames fall elsewhere.
    const frame = 1000 / 60;
    /** The face's width, as a share of the card, in each frame of the flip. */
    const faceWidths = (flight: number, { delay, duration }: FlipWindow, phase = 0) => {
      const widths: number[] = [];
      for (let k = 0; phase + k * frame <= flight; k++) {
        const progress = (phase + k * frame - delay) / duration;
        if (progress <= 0 || progress >= 1) continue;
        widths.push(Math.abs(Math.cos((flipPoseAt(progress).phiDeg * Math.PI) / 180)));
      }
      return widths;
    };
    /** …in the frames where it is under half the card, in whole percent. */
    const narrowPercent = (widths: number[]) =>
      widths.filter((width) => width < 0.5).map((width) => Math.round(width * 100));
    const under = (widths: number[], share: number) => widths.filter((width) => width < share).length;

    it('keeps the shortest flight narrow for three frames, where 200ms gave it one and 40 % one', () => {
      // The face is under 15 % of the card while the flip is within 0.079 of
      // its middle (15.8 % of the flip; see `doubleSurge`), and under 30 %
      // within 0.128 of it (25.6 %).
      //
      // 300ms, the shortest flight: a 240ms flip from 30ms. Half the flight
      // is 150ms = 9 frames, so a frame lands on edge-on (the clamp: cos 89°
      // = 1.7 % of the card). Its neighbours are 16.7ms away, 16.7 / 240 =
      // 0.069 of the flip: inside 0.079, at 13 %. The next ones, 0.139 away,
      // are outside 0.128: 34 %.
      const short = faceWidths(300, flipWindowFor(300));
      expect(narrowPercent(short)).toEqual([34, 13, 2, 13, 34]);
      expect([under(short, 0.15), under(short, 0.3)]).toEqual([3, 3]);
      // With a minimum of 200ms: a 200ms flip from 50ms. The neighbours are
      // 16.7 / 200 = 0.083 of the flip away, just outside 0.079: 16 %, and
      // the edge-on frame alone is under 15 %. The next ones, 0.167 away: 45 %.
      const shortAt200 = faceWidths(300, { delay: 50, duration: 200 });
      expect(narrowPercent(shortAt200)).toEqual([45, 16, 2, 16, 45]);
      expect([under(shortAt200, 0.15), under(shortAt200, 0.3)]).toEqual([1, 3]);
      // With 40 % of the flight alone: a 120ms flip from 90ms. The neighbours
      // are 16.7 / 120 = 0.139 of the flip away: 34 %.
      const shortAtFortyPercent = faceWidths(300, { delay: 90, duration: FLIP_WINDOW_FRACTION * 300 });
      expect(narrowPercent(shortAtFortyPercent)).toEqual([34, 2, 34]);
      expect([under(shortAtFortyPercent, 0.15), under(shortAtFortyPercent, 0.3)]).toEqual([1, 1]);
      // The longest flight is untouched: a 320ms flip from 240ms, a frame on
      // edge-on (400ms = 24 frames). Its neighbours, 16.7 / 320 = 0.052 of the
      // flip away, are inside 0.079; the next ones, 0.104 away, inside 0.128:
      // three frames under 15 %, five under 30 %.
      const long = faceWidths(800, flipWindowFor(800));
      expect(narrowPercent(long)).toEqual([41, 22, 9, 2, 9, 22, 41]);
      expect([under(long, 0.15), under(long, 0.3)]).toEqual([3, 5]);
    });

    it('keeps every flight under 15 % for at least two frames, whatever the phase', () => {
      // The face is under 15 % for 15.8 % of the flip: 37.9ms of a 240ms
      // flip, more than two frame periods (33.3ms), so two frames always fall
      // in it. 31.6ms of a 200ms flip is less than two: some flights get one.
      // Two at any phase take a flip of more than 33.3 / 0.158 = 211ms.
      const phases = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((share) => share * frame);
      const fewest = (window: (flight: number) => FlipWindow, from: number, to: number) => {
        let least = Infinity;
        for (let flight = from; flight <= to; flight++) {
          for (const phase of phases) least = Math.min(least, under(faceWidths(flight, window(flight), phase), 0.15));
        }
        return least;
      };
      expect(fewest(flipWindowFor, 300, 800)).toBe(2);
      const withMinimumOf200 = (flight: number) => {
        const duration = Math.min(flight, Math.max(0.4 * flight, 200));
        return { delay: (flight - duration) / 2, duration };
      };
      expect(fewest(withMinimumOf200, 300, 599)).toBe(1);
      // On every flight the minimum reaches, 300 to 599ms, a 60 Hz screen shows
      // the face under 15 % for two or three frames and under 30 % (61.4ms of
      // the flip, 3.7 frame periods) for three or four.
      const counts = new Set<string>();
      for (let flight = 300; flight < 600; flight++) {
        for (const phase of phases) {
          const widths = faceWidths(flight, flipWindowFor(flight), phase);
          counts.add(`${under(widths, 0.15)} / ${under(widths, 0.3)}`);
        }
      }
      expect([...counts].sort()).toEqual(['2 / 3', '2 / 4', '3 / 3']);
    });
  });
});

describe('flipAngleAt', () => {
  it('is 90° exactly half-way, whatever the mid speed', () => {
    expect(flipAngleAt(0.5)).toBeCloseTo(90, 10);
    for (const mid of [0, 1, 2]) {
      expect(flipAngleAt(0.5, mid)).toBeCloseTo(90, 10);
    }
  });

  it('follows the curve in between', () => {
    // 180° × the hand-worked values of doubleSurge above:
    // 180·0.037182 = 6.693, 180·0.210211 = 37.838, 180·0.406548 = 73.179.
    expect(flipAngleAt(0.125)).toBeCloseTo(6.693, 2);
    expect(flipAngleAt(0.25)).toBeCloseTo(37.838, 2);
    expect(flipAngleAt(0.375)).toBeCloseTo(73.179, 2);
    expect(flipAngleAt(0.875)).toBeCloseTo(180 - 6.693, 2);
    // With another mid speed, at t = 1/4: 180·(0.25 - 1/(4π)) = 30.676.
    expect(flipAngleAt(0.25, 1)).toBeCloseTo(30.676, 2);
  });

  it('starts flat, ends flat, and ignores progress outside the window', () => {
    expect(flipAngleAt(0)).toBe(0);
    expect(flipAngleAt(1)).toBe(180);
    expect(flipAngleAt(-0.2)).toBe(0);
    expect(flipAngleAt(1.4)).toBe(180);
  });
});

describe('flipPoseAt', () => {
  it('shows the start face up to edge-on and the end face from there', () => {
    expect(flipPoseAt(0)).toEqual({ face: 'start', phiDeg: 0 });
    expect(flipPoseAt(0.3).face).toBe('start');
    expect(flipPoseAt(0.3).phiDeg).toBeCloseTo(flipAngleAt(0.3), 12);
    expect(flipPoseAt(0.7).face).toBe('end');
    expect(flipPoseAt(0.7).phiDeg).toBeCloseTo(flipAngleAt(0.7) - 180, 12);
    expect(flipPoseAt(1)).toEqual({ face: 'end', phiDeg: 0 });
  });

  it('never renders a piece closer to edge-on than the clamp', () => {
    expect(flipPoseAt(0.4999)).toEqual({ face: 'start', phiDeg: FLIP_MAX_EDGE_ON_DEG });
    expect(flipPoseAt(0.5)).toEqual({ face: 'end', phiDeg: -FLIP_MAX_EDGE_ON_DEG });
    expect(flipPoseAt(0.5001)).toEqual({ face: 'end', phiDeg: -FLIP_MAX_EDGE_ON_DEG });
    for (let i = 0; i <= 1000; i++) {
      expect(Math.abs(flipPoseAt(i / 1000).phiDeg)).toBeLessThanOrEqual(FLIP_MAX_EDGE_ON_DEG);
    }
  });

  it('follows the curve at another mid speed when given one', () => {
    expect(flipPoseAt(0.25, 1).phiDeg).toBeCloseTo(flipAngleAt(0.25, 1), 12);
    expect(flipPoseAt(0.75, 1).phiDeg).toBeCloseTo(flipAngleAt(0.75, 1) - 180, 12);
  });
});

describe('slabSilhouetteWidth', () => {
  it('is W·|cos θ| + t·|sin θ|', () => {
    expect(slabSilhouetteWidth(70, 3, 0)).toBeCloseTo(70, 10);
    expect(slabSilhouetteWidth(70, 3, 90)).toBeCloseTo(3, 10);
    expect(slabSilhouetteWidth(70, 3, 180)).toBeCloseTo(70, 10);
    expect(slabSilhouetteWidth(70, 3, 60)).toBeCloseTo(35 + 3 * Math.sin(Math.PI / 3), 10);
    expect(slabSilhouetteWidth(46, 2, -89)).toBeCloseTo(46 * cos(89) + 2 * sin(89), 10);
  });

  it('never gets narrower than the thickness minus a hair, even at the clamp', () => {
    for (const [width, thickness] of [
      [70, 3],
      [46, 2],
      [70, 4],
      [46, 3],
    ]) {
      for (let i = 0; i <= 1000; i++) {
        const { phiDeg } = flipPoseAt(i / 1000);
        expect(slabSilhouetteWidth(width, thickness, phiDeg)).toBeGreaterThan(thickness - 0.001);
      }
    }
  });
});

describe('slabLayerDepths', () => {
  it('stacks round(t) layers from just behind the face down to the back of the slab', () => {
    expect(slabLayerDepths(2)).toEqual([0, -1]);
    expect(slabLayerDepths(3)).toEqual([0.5, -0.5, -1.5]);
    expect(slabLayerDepths(4)).toEqual([1, 0, -1, -2]);
  });

  it('always ends at -t/2, so face plus layers span the whole thickness', () => {
    for (const thickness of [0.4, 1, 2, 2.5, 3, 4, 6, 9]) {
      const depths = slabLayerDepths(thickness);
      expect(depths[depths.length - 1]).toBeCloseTo(-thickness / 2, 12);
      expect(thickness / 2 - depths[0]).toBeCloseTo(thickness / depths.length, 12);
    }
  });

  it('rounds a thickness that is not a whole number of pixels to the nearest layer', () => {
    expect(slabLayerDepths(2.6)).toHaveLength(3);
    expect(slabLayerDepths(2.4)).toHaveLength(2);
    expect(slabLayerDepths(2.6)[2]).toBeCloseTo(-1.3, 12);
  });

  it('keeps one layer for a hairline slab and none for no thickness', () => {
    expect(slabLayerDepths(0.4)).toHaveLength(1);
    expect(slabLayerDepths(0)).toEqual([]);
    expect(slabLayerDepths(-2)).toEqual([]);
    expect(slabLayerDepths(Number.NaN)).toEqual([]);
  });

  it('never asks for more layers than are mounted', () => {
    expect(slabLayerDepths(9)).toHaveLength(MAX_SLAB_EDGE_LAYERS);
    expect(slabLayerDepths(9, 2)).toEqual([0, -4.5]);
    expect(slabLayerDepths(3, 0)).toEqual([]);
  });
});

describe('describeSlab', () => {
  it('gathers what the builders need to know about one card', () => {
    expect(describeSlab(70, 3)).toEqual({ cardWidth: 70, thickness: 3, layerDepths: [0.5, -0.5, -1.5], turn: 1 });
    expect(describeSlab(46, 2).layerDepths).toEqual([0, -1]);
    expect(describeSlab(70, 9, { maxLayers: 2 })).toEqual({
      cardWidth: 70,
      thickness: 9,
      layerDepths: [0, -4.5],
      turn: 1,
    });
  });

  it('carries the way the card turns, face up unless it is told otherwise', () => {
    expect(describeSlab(70, 3, { turn: -1 })).toEqual({
      cardWidth: 70,
      thickness: 3,
      layerDepths: [0.5, -0.5, -1.5],
      turn: -1,
    });
    expect(describeSlab(70, 3, { turn: 1 })).toEqual(describeSlab(70, 3));
  });
});

describe('sampleFlip', () => {
  const samples = sampleFlip();

  it('covers the window in order, from flat to flat', () => {
    expect(samples[0]).toEqual({ offset: 0, face: 'start', phiDeg: 0 });
    expect(samples[samples.length - 1]).toEqual({ offset: 1, face: 'end', phiDeg: 0 });
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].offset).toBeGreaterThanOrEqual(samples[i - 1].offset);
    }
  });

  it('has exactly two samples at 0.5: +89° on the start face, then -89° on the end face', () => {
    const atEdgeOn = samples.filter((sample) => sample.offset === 0.5);
    expect(atEdgeOn).toEqual([
      { offset: 0.5, face: 'start', phiDeg: FLIP_MAX_EDGE_ON_DEG },
      { offset: 0.5, face: 'end', phiDeg: -FLIP_MAX_EDGE_ON_DEG },
    ]);
    // …and it is the only duplicated offset.
    expect(new Set(samples.map((sample) => sample.offset)).size).toBe(samples.length - 1);
  });

  it('samples the curve itself, apart from the clamp', () => {
    for (const { offset, face, phiDeg } of samples) {
      if (offset === 0.5) continue;
      const exact = flipPoseAt(offset);
      expect(face).toBe(exact.face);
      expect(phiDeg).toBeCloseTo(exact.phiDeg, 9);
    }
  });

  it('marks where the clamp starts and stops holding the angle', () => {
    const held = samples.filter((sample) => Math.abs(sample.phiDeg) === FLIP_MAX_EDGE_ON_DEG);
    expect(held).toHaveLength(4);
    const [entry, , , exit] = held;
    expect(flipAngleAt(entry.offset)).toBeCloseTo(FLIP_MAX_EDGE_ON_DEG, 6);
    expect(flipAngleAt(exit.offset)).toBeCloseTo(180 - FLIP_MAX_EDGE_ON_DEG, 6);
    // The card is slow there, so the hold is not negligible. By hand: at
    // mid-flip it turns at 0.5 × 180° = 90° per flip, so the last degree
    // before edge-on and the first one after take 1/90 of the flip each:
    // 2.2 % of the flip, 7ms of the longest one (0.4 × 800ms = 320ms) —
    // under half a frame at 60 Hz. The shortest flip is 240ms: 5.3ms.
    expect(exit.offset - entry.offset).toBeCloseTo(2 / 90, 3);
    expect((exit.offset - entry.offset) * flipWindowFor(800).duration).toBeLessThan(1000 / 60 / 2);
    expect((exit.offset - entry.offset) * flipWindowFor(300).duration).toBeCloseTo(5.3, 1);
  });

  it('samples the curve at another mid speed when given one', () => {
    for (const { offset, face, phiDeg } of sampleFlip(FLIP_KEYFRAME_SAMPLES, 2)) {
      if (offset === 0.5) continue;
      const exact = flipPoseAt(offset, 2);
      expect(face).toBe(exact.face);
      expect(phiDeg).toBeCloseTo(exact.phiDeg, 9);
    }
    // Without a slowdown the card is through the clamp four times sooner.
    const held = sampleFlip(FLIP_KEYFRAME_SAMPLES, 2).filter(
      (sample) => Math.abs(sample.phiDeg) === FLIP_MAX_EDGE_ON_DEG,
    );
    expect(held[3].offset - held[0].offset).toBeCloseTo(2 / 360, 3);
  });

  it('is symmetric', () => {
    samples.forEach((sample, index) => {
      const mirror = samples[samples.length - 1 - index];
      expect(mirror.offset).toBeCloseTo(1 - sample.offset, 12);
      expect(mirror.phiDeg).toBeCloseTo(-sample.phiDeg, 12);
    });
  });

  it('drops samples that would fall inside the hold when asked for very many steps', () => {
    const dense = sampleFlip(1000);
    for (let i = 1; i < dense.length; i++) {
      expect(dense[i].offset).toBeGreaterThanOrEqual(dense[i - 1].offset);
    }
    // Still exactly four clamped poses: nothing was sampled between the two clamp marks.
    expect(dense.filter((sample) => Math.abs(sample.phiDeg) === FLIP_MAX_EDGE_ON_DEG)).toHaveLength(4);
    expect(dense.length).toBeLessThan(1000 + 4);
  });

  it('uses the requested number of steps', () => {
    // steps + 1 curve samples, the duplicate at 0.5 and the two clamp marks.
    expect(sampleFlip(8)).toHaveLength(8 + 1 + 1 + 2);
    expect(samples).toHaveLength(FLIP_KEYFRAME_SAMPLES + 4);
    expect(sampleFlip(0).map((sample) => sample.offset)).toEqual(sampleFlip(2).map((sample) => sample.offset));
  });
});

describe('pieceTransform', () => {
  it('is the flat projection of rotateY(φ) translateZ(z)', () => {
    expect(pieceTransform(0, 0)).toBe('translateX(0px) scaleX(1)');
    expect(pieceTransform(1.5, 0)).toBe('translateX(0px) scaleX(1)');
    expect(pieceTransform(2, 30)).toBe('translateX(1px) scaleX(0.866)');
    expect(pieceTransform(2, -30)).toBe('translateX(-1px) scaleX(0.866)');
    expect(pieceTransform(-1.5, 89)).toBe('translateX(-1.4998px) scaleX(0.0175)');
  });

  it('never prints a negative zero or an exponent', () => {
    expect(pieceTransform(-1e-9, -1e-9)).toBe('translateX(0px) scaleX(1)');
  });
});

describe('edgeLayerTransform', () => {
  const slab = describeSlab(70, 3);

  it('is a card flat behind the face while the card is flat', () => {
    for (const depth of slab.layerDepths) {
      expect(edgeLayerTransform(depth, slab, 0)).toBe('translateX(0px) scaleX(1)');
    }
  });

  it('makes the last layer the whole silhouette, centred on the card', () => {
    for (const phiDeg of [10, 45, 80, 89, -89, -60, -5]) {
      const { translateX, scaleX } = parse(edgeLayerTransform(-1.5, slab, phiDeg));
      expect(translateX).toBe(0);
      expect(scaleX * 70).toBeCloseTo(slabSilhouetteWidth(70, 3, phiDeg), 2);
    }
    // Edge-on, by hand: 70·cos 89° + 3·sin 89° = 1.2217 + 2.9995 = 4.2212px.
    expect(edgeLayerTransform(-1.5, slab, 89)).toBe('translateX(0px) scaleX(0.0603)');
  });

  it('stretches each layer over everything between its depth and the face', () => {
    for (const depth of [0.5, -0.5, -1.5]) {
      for (const phiDeg of [30, 89, -89, -45]) {
        const shown = edgesOf(edgeLayerTransform(depth, slab, phiDeg), 70);
        const exact = exactLayer(depth, 3, phiDeg, 70);
        expect(shown.left).toBeCloseTo(exact.left, 2);
        expect(shown.right).toBeCloseTo(exact.right, 2);
      }
    }
    // By hand at 30°, layer starting at -0.5: from -0.5·sin 30° to 1.5·sin 30°,
    // i.e. centred on 0.25px and 70·cos 30° + 2·sin 30° = 61.62px wide.
    expect(edgeLayerTransform(-0.5, slab, 30)).toBe('translateX(0.25px) scaleX(0.8803)');
  });

  it('is the face itself for a layer that starts at the face', () => {
    expect(edgeLayerTransform(1.5, slab, 40)).toBe(pieceTransform(1.5, 40));
    expect(edgeLayerTransform(1.5, slab, -89)).toBe(pieceTransform(1.5, -89));
  });

  it('is never thinner than what lies between its depth and the face, however thin the card looks', () => {
    // Exactly edge-on a sheet has no width at all; the layer still has its depth.
    expect(parse(edgeLayerTransform(-1.5, slab, 90)).scaleX * 70).toBeCloseTo(3, 2);
    expect(parse(edgeLayerTransform(-1, describeSlab(46, 2), 89)).scaleX * 46).toBeCloseTo(2.8, 1);
  });

  it('falls back to a plain sheet when the card width is not measurable', () => {
    expect(edgeLayerTransform(-1.5, describeSlab(0, 3), 60)).toBe('translateX(0px) scaleX(0.5)');
  });

  it('is mirrored while the end face shows: the same box, drawn the other way round', () => {
    for (const depth of slab.layerDepths) {
      for (const phiDeg of [0, 30, 89, -89, -45, -5]) {
        const upright = edgeLayerTransform(depth, slab, phiDeg, 'start');
        const mirrored = edgeLayerTransform(depth, slab, phiDeg, 'end');
        expect(parse(mirrored).translateX).toBe(parse(upright).translateX);
        expect(parse(mirrored).scaleX).toBe(-parse(upright).scaleX);
        expect(edgesOf(mirrored, 70)).toEqual(edgesOf(upright, 70));
      }
    }
    // By hand at -30°, the layer that starts at -0.5 behind the end face:
    // centred on -0.25px, 61.62px wide (0.8803 of the card), mirrored.
    expect(edgeLayerTransform(-0.5, slab, -30, 'end')).toBe('translateX(-0.25px) scaleX(-0.8803)');
    // Without a face, the start face's: upright.
    expect(edgeLayerTransform(-0.5, slab, 30)).toBe(edgeLayerTransform(-0.5, slab, 30, 'start'));
  });

  it('is what rotateY projects to past 90°: a sheet at the face is scaled by cos θ, negative', () => {
    // The end face shows from θ = 90° to 180°, at φ = θ - 180°.
    for (const theta of [91, 100, 135, 170, 180]) {
      const { scaleX } = parse(edgeLayerTransform(slab.thickness / 2, slab, theta - 180, 'end'));
      expect(scaleX).toBeCloseTo(cos(theta), 3);
      expect(scaleX).toBeLessThan(0);
    }
  });
});

describe('keyframe builders', () => {
  const thickness = 3;
  const cardWidth = 70;
  const slab = describeSlab(cardWidth, thickness);
  const startFace = buildFaceKeyframes('start', slab);
  const endFace = buildFaceKeyframes('end', slab);
  const layers = slab.layerDepths.map((depth) => buildEdgeLayerKeyframes(depth, slab));
  const shadow = buildShadowKeyframes(slab);
  const everyTrack = [startFace, endFace, ...layers, shadow];

  it('gives every keyframe of every piece the same function list', () => {
    for (const track of everyTrack) {
      for (const keyframe of track) {
        expect(keyframe.transform).toMatch(PIECE_TRANSFORM);
      }
    }
    expect(HIDDEN_PIECE_TRANSFORM).toMatch(PIECE_TRANSFORM);
  });

  it('sets an explicit offset on every keyframe, in order, from 0 to 1', () => {
    for (const track of everyTrack) {
      expect(track[0].offset).toBe(0);
      expect(track[track.length - 1].offset).toBe(1);
      for (let i = 1; i < track.length; i++) {
        expect(track[i].offset).toBeGreaterThanOrEqual(track[i - 1].offset);
      }
    }
  });

  it('puts two keyframes at 0.5 on every piece, so the swap is a jump and not a tween', () => {
    for (const track of everyTrack) {
      expect(track.filter((keyframe) => keyframe.offset === 0.5)).toHaveLength(2);
    }
  });

  it('starts and ends the visible faces flat', () => {
    expect(startFace[0].transform).toBe('translateX(0px) scaleX(1)');
    expect(endFace[endFace.length - 1].transform).toBe('translateX(0px) scaleX(1)');
  });

  it('collapses each face for the half of the flip that belongs to the other one', () => {
    const [startAt89, startHidden] = startFace.filter((keyframe) => keyframe.offset === 0.5);
    expect(startAt89.transform).toBe(pieceTransform(thickness / 2, FLIP_MAX_EDGE_ON_DEG));
    expect(startHidden.transform).toBe(HIDDEN_PIECE_TRANSFORM);
    expect(startFace[startFace.length - 1]).toEqual({ offset: 1, transform: HIDDEN_PIECE_TRANSFORM });
    for (const progress of [0.5001, 0.6, 0.8, 1]) {
      expect(interpolate(startFace, progress).scaleX).toBe(0);
    }

    const [endHidden, endAt89] = endFace.filter((keyframe) => keyframe.offset === 0.5);
    expect(endHidden.transform).toBe(HIDDEN_PIECE_TRANSFORM);
    expect(endAt89.transform).toBe(pieceTransform(thickness / 2, -FLIP_MAX_EDGE_ON_DEG));
    expect(endFace[0]).toEqual({ offset: 0, transform: HIDDEN_PIECE_TRANSFORM });
    for (const progress of [0, 0.2, 0.4, 0.4999]) {
      expect(interpolate(endFace, progress).scaleX).toBe(0);
    }
  });

  it('jumps the layers nearer the face to its other side at 0.5, and leaves the whole slab where it is', () => {
    // The first layer is the solid between depth 0.5 and the face at 1.5:
    // centred 1px to the side the face is on.
    const [frontBefore, frontAfter] = layers[0].filter((keyframe) => keyframe.offset === 0.5);
    expect(parse(frontBefore.transform).translateX).toBeCloseTo(sin(89), 3);
    expect(parse(frontAfter.transform).translateX).toBeCloseTo(-sin(89), 3);
    // Just as wide, and mirrored from then on: the slab is seen from its other side.
    expect(parse(frontAfter.transform).scaleX).toBe(-parse(frontBefore.transform).scaleX);

    // The last one is the silhouette itself: the swap changes nothing about
    // where it is, only which way round it is drawn.
    const [backBefore, backAfter] = layers[layers.length - 1].filter((keyframe) => keyframe.offset === 0.5);
    expect(parse(backBefore.transform).translateX).toBe(0);
    expect(parse(backAfter.transform).translateX).toBe(0);
    expect(parse(backAfter.transform).scaleX).toBe(-parse(backBefore.transform).scaleX);
  });

  it('never collapses an edge layer inside the window — that is the base style’s job outside it', () => {
    for (const layer of layers) {
      for (const keyframe of layer) {
        expect(Math.abs(parse(keyframe.transform).scaleX)).toBeGreaterThanOrEqual(0.0175);
      }
      // Flat behind the face at both ends of the window: nothing protrudes
      // when the animation takes over from, and hands back to, `scaleX(0)`.
      // At the end it is mirrored, behind the end face.
      expect(layer[0].transform).toBe('translateX(0px) scaleX(1)');
      expect(layer[layer.length - 1].transform).toBe('translateX(0px) scaleX(-1)');
    }
  });

  it('draws every edge layer upright while the start face shows and mirrored while the end face does', () => {
    // So a layer cut like the face the card leaves with is cut like the
    // other face from mid-flip on: a card's back is its front mirrored.
    const samples = sampleFlip();
    for (const layer of layers) {
      expect(layer.map((keyframe) => keyframe.offset)).toEqual(samples.map((sample) => sample.offset));
      layer.forEach((keyframe, index) => {
        const { face } = samples[index];
        expect(Math.sign(parse(keyframe.transform).scaleX), `${face} face, offset ${keyframe.offset}`).toBe(
          face === 'end' ? -1 : 1,
        );
      });
    }
  });

  it('squeezes the shadow to the silhouette and keeps it centred', () => {
    for (const keyframe of shadow) {
      expect(parse(keyframe.transform).translateX).toBe(0);
    }
    expect(shadow[0].transform).toBe('translateX(0px) scaleX(1)');
    expect(shadow[shadow.length - 1].transform).toBe('translateX(0px) scaleX(1)');
    const [before, after] = shadow.filter((keyframe) => keyframe.offset === 0.5);
    expect(before).toEqual(after);
    expect(parse(before.transform).scaleX * cardWidth).toBeCloseTo(slabSilhouetteWidth(cardWidth, thickness, 89), 2);
  });

  it('leaves the shadow alone when the card width is not measurable', () => {
    for (const keyframe of buildShadowKeyframes(describeSlab(0, thickness))) {
      expect(keyframe.transform).toBe('translateX(0px) scaleX(1)');
    }
  });

  it.each([
    { cardWidth: 70, thickness: 3 },
    { cardWidth: 46, thickness: 2 },
    { cardWidth: 70, thickness: 4 },
    { cardWidth: 46, thickness: 3 },
    { cardWidth: 70, thickness: 2 },
    // Thicker than the six layers that are mounted, on the narrow card.
    { cardWidth: 46, thickness: 9 },
  ])(
    'draws a $cardWidth px card $thickness px thick as W·|cos θ| + t·|sin θ| at every sample',
    ({ cardWidth: width, thickness: thick }) => {
      const thisSlab = describeSlab(width, thick);
      const samples = sampleFlip();
      const faces = {
        start: buildFaceKeyframes('start', thisSlab),
        end: buildFaceKeyframes('end', thisSlab),
      };
      const edgeLayers = thisSlab.layerDepths.map((depth) => buildEdgeLayerKeyframes(depth, thisSlab));
      const shadowTrack = buildShadowKeyframes(thisSlab);

      samples.forEach((sample, index) => {
        // Each keyframe list mirrors `samples`; the faces only keep their own half.
        const faceTrack = faces[sample.face];
        const faceIndex = sample.face === 'start' ? index : index - (samples.length - faceTrack.length);
        const pieces = [faceTrack[faceIndex], ...edgeLayers.map((layer) => layer[index])].map((keyframe) => {
          expect(keyframe.offset).toBe(sample.offset);
          return edgesOf(keyframe.transform, width);
        });
        const silhouette =
          Math.max(...pieces.map((piece) => piece.right)) - Math.min(...pieces.map((piece) => piece.left));
        const theta = sample.face === 'start' ? sample.phiDeg : sample.phiDeg + 180;
        const expected = slabSilhouetteWidth(width, thick, theta);

        expect(silhouette).toBeCloseTo(expected, 2);
        expect(silhouette).toBeGreaterThan(thick - 0.01);
        expect(parse(shadowTrack[index].transform).scaleX * width).toBeCloseTo(expected, 2);

        // Solid by construction, even at the clamp where the face is a
        // sliver and sheets one pixel apart would be a comb: the last layer
        // alone covers the whole silhouette, and face and nearer layers lie
        // inside the layer behind them.
        const [face, ...layersFrontToBack] = pieces;
        const back = layersFrontToBack[layersFrontToBack.length - 1];
        expect(back.right - back.left).toBeCloseTo(expected, 2);
        [face, ...layersFrontToBack].forEach((piece, position, frontToBack) => {
          const behind = frontToBack[position + 1];
          if (!behind) return;
          expect(piece.left).toBeGreaterThanOrEqual(behind.left - ROUNDING);
          expect(piece.right).toBeLessThanOrEqual(behind.right + ROUNDING);
        });
      });
    },
  );

  it('keeps the slab centred on the card: it grows by t·|sin φ|/2 on each side of the face width', () => {
    const samples = sampleFlip();
    samples.forEach((sample, index) => {
      const back = edgesOf(layers[layers.length - 1][index].transform, cardWidth);
      const front = edgesOf(pieceTransform(thickness / 2, sample.phiDeg), cardWidth);
      expect(Math.abs(Math.min(back.left, front.left) + Math.max(back.right, front.right))).toBeLessThan(ROUNDING);
    });
  });
});

describe('edge window', () => {
  const cardWidth = 70;
  const thickness = 3;
  const samples = sampleFlip();
  const slab = describeSlab(cardWidth, thickness);
  const { window: windowTrack, stack } = buildEdgeWindowKeyframes(slab);
  const face = { start: buildFaceKeyframes('start', slab), end: buildFaceKeyframes('end', slab) };
  const back = buildEdgeLayerKeyframes(-thickness / 2, slab);

  it('is a plain translation with the same function list as every other piece', () => {
    for (const keyframe of [...windowTrack, ...stack]) {
      expect(keyframe.transform).toMatch(PIECE_TRANSFORM);
      expect(parse(keyframe.transform).scaleX).toBe(1);
    }
    expect(windowTrack.map((keyframe) => keyframe.offset)).toEqual(samples.map((sample) => sample.offset));
  });

  it('never moves the layers: the stack undoes the window exactly', () => {
    windowTrack.forEach((keyframe, index) => {
      expect(stack[index].offset).toBe(keyframe.offset);
      expect(parse(stack[index].transform).translateX + parse(keyframe.transform).translateX).toBe(0);
    });
  });

  it('reaches one pixel under the face when the card is edge-on', () => {
    // Two anti-aliased edges that merely abut leave a hairline of board.
    expect(EDGE_WINDOW_OVERLAP).toBe(1);
    const start = edgeWindowOffset(slab, { face: 'start', phiDeg: 90 });
    // By hand: (1.5 + 1)·sin 90° - 35·(1 + cos 90°) = -32.5, i.e. the window's
    // right edge at +2.5 when the face (zero-width there) is at +1.5.
    expect(start).toBeCloseTo(-32.5, 10);
    expect(start + cardWidth / 2 - thickness / 2).toBeCloseTo(EDGE_WINDOW_OVERLAP, 10);
  });

  it('sits entirely beside the card while the card is flat, so nothing is painted', () => {
    expect(windowTrack[0].transform).toBe('translateX(-70px) scaleX(1)');
    expect(windowTrack[windowTrack.length - 1].transform).toBe('translateX(70px) scaleX(1)');
    expect(edgeWindowOffset(describeSlab(46, 2), { face: 'start', phiDeg: 0 })).toBe(-46);
    expect(edgeWindowOffset(describeSlab(46, 2), { face: 'end', phiDeg: 0 })).toBe(46);
  });

  it('jumps from the left of the start face to the right of the end face at 0.5', () => {
    const [before, after] = windowTrack.filter((keyframe) => keyframe.offset === 0.5);
    expect(parse(before.transform).translateX).toBeLessThan(0);
    expect(parse(after.transform).translateX).toBe(-parse(before.transform).translateX);
  });

  it('follows the trailing edge of the visible face, reaching just under it', () => {
    samples.forEach((sample, index) => {
      const faceTrack = face[sample.face];
      const faceIndex = sample.face === 'start' ? index : index - (samples.length - faceTrack.length);
      const visibleFace = edgesOf(faceTrack[faceIndex].transform, cardWidth);
      const windowBox = edgesOf(windowTrack[index].transform, cardWidth);
      const reach = EDGE_WINDOW_OVERLAP * Math.abs(sin(sample.phiDeg));

      if (sample.face === 'start') {
        expect(windowBox.right - visibleFace.left).toBeCloseTo(reach, 2);
      } else {
        expect(visibleFace.right - windowBox.left).toBeCloseTo(reach, 2);
      }
      expect(reach).toBeLessThanOrEqual(EDGE_WINDOW_OVERLAP);
    });
  });

  it('is wide enough for the whole side of the slab', () => {
    samples.forEach((sample, index) => {
      const windowBox = edgesOf(windowTrack[index].transform, cardWidth);
      const backLayer = edgesOf(back[index].transform, cardWidth);
      if (sample.face === 'start') expect(backLayer.left).toBeGreaterThanOrEqual(windowBox.left);
      else expect(backLayer.right).toBeLessThanOrEqual(windowBox.right);
    });
  });

  it('stays glued to the face between keyframes too', () => {
    // Window and face are linear in the same two quantities (sin φ, cos φ), so
    // interpolating each of them linearly cannot pull them apart.
    for (const progress of [0.07, 0.31, 0.44, 0.493, 0.507, 0.58, 0.83]) {
      const pose = flipPoseAt(progress);
      const visibleFace = interpolate(face[pose.face], progress);
      const windowBox = interpolate(windowTrack, progress);
      const faceEdge = visibleFace.translateX + (pose.face === 'start' ? -1 : 1) * (cardWidth / 2) * visibleFace.scaleX;
      const windowEdge = windowBox.translateX + (pose.face === 'start' ? 1 : -1) * (cardWidth / 2);
      const overlap = pose.face === 'start' ? windowEdge - faceEdge : faceEdge - windowEdge;
      expect(overlap).toBeGreaterThanOrEqual(-0.005);
      expect(overlap).toBeLessThanOrEqual(EDGE_WINDOW_OVERLAP + 0.005);
    }
  });
});

describe('which way the card turns', () => {
  const cardWidth = 70;
  const thickness = 3;
  const faceUp = describeSlab(cardWidth, thickness);
  const faceDown = describeSlab(cardWidth, thickness, { turn: -1 });
  /** Instants inside the flip, on both sides of edge-on but not on it. */
  const INSTANTS = [0.05, 0.15, 0.25, 0.35, 0.42, 0.48, 0.52, 0.58, 0.65, 0.75, 0.85, 0.95];

  /** Where the visible face and the back of the slab are at `progress`, in px from the card centre. */
  const poseAt = (slab: typeof faceUp, progress: number) => {
    const face = progress < 0.5 ? 'start' : 'end';
    const faceAt = interpolate(buildFaceKeyframes(face, slab), progress);
    const backAt = interpolate(buildEdgeLayerKeyframes(Math.min(...slab.layerDepths), slab), progress);
    const box = ({ translateX, scaleX }: { translateX: number; scaleX: number }) => ({
      left: translateX - (slab.cardWidth / 2) * Math.abs(scaleX),
      right: translateX + (slab.cardWidth / 2) * Math.abs(scaleX),
    });
    return { face: box(faceAt), back: box(backAt), backMirrored: backAt.scaleX < 0 };
  };
  /** The side of the slab sticks out on the left or on the right of the visible face. */
  const sideShowsOn = (slab: typeof faceUp, progress: number) => {
    const { face, back } = poseAt(slab, progress);
    if (back.left < face.left - ROUNDING) return 'left';
    if (back.right > face.right + ROUNDING) return 'right';
    return 'nowhere';
  };

  it('turns a card going face down the other way, every other card the way a draw does', () => {
    expect(flipTurnFor(true, false)).toBe(-1);
    expect(flipTurnFor(false, true)).toBe(1);
    // A card that keeps its side never turns over; nothing reads its turn.
    expect(flipTurnFor(true, true)).toBe(1);
    expect(flipTurnFor(false, false)).toBe(1);
  });

  it('shows the side of a card turning face up left of the face it leaves with, then right of the face it lands on', () => {
    for (const progress of INSTANTS) {
      expect(sideShowsOn(faceUp, progress), `at ${progress}`).toBe(progress < 0.5 ? 'left' : 'right');
    }
  });

  it('shows the side of a card turning face down right of the face it leaves with, then left of the face it lands on', () => {
    for (const progress of INSTANTS) {
      expect(sideShowsOn(faceDown, progress), `at ${progress}`).toBe(progress < 0.5 ? 'right' : 'left');
    }
  });

  it('samples the same instants and faces either way, with every angle negated for a card turning face down', () => {
    const up = sampleFlip();
    const down = sampleFlip(FLIP_KEYFRAME_SAMPLES, undefined, -1);
    expect(down.map(({ offset, face }) => ({ offset, face }))).toEqual(
      up.map(({ offset, face }) => ({ offset, face })),
    );
    down.forEach((sample, index) => expect(sample.phiDeg, `sample ${index}`).toBe(-up[index].phiDeg || 0));
    // No negative zero: it would be printed into a transform as "-0".
    expect(down.filter((sample) => Object.is(sample.phiDeg, -0))).toEqual([]);
  });

  it('holds the clamp on the other side: -89° on the start face, then +89° on the end face, two keyframes at 0.5', () => {
    const down = sampleFlip(FLIP_KEYFRAME_SAMPLES, undefined, -1);
    expect(down.filter((sample) => sample.offset === 0.5)).toEqual([
      { offset: 0.5, face: 'start', phiDeg: -FLIP_MAX_EDGE_ON_DEG },
      { offset: 0.5, face: 'end', phiDeg: FLIP_MAX_EDGE_ON_DEG },
    ]);
    expect(Math.max(...down.map((sample) => Math.abs(sample.phiDeg)))).toBe(FLIP_MAX_EDGE_ON_DEG);
    const { window, stack } = buildEdgeWindowKeyframes(faceDown);
    for (const keyframes of [
      buildFaceKeyframes('start', faceDown),
      buildFaceKeyframes('end', faceDown),
      buildShadowKeyframes(faceDown),
      window,
      stack,
      ...faceDown.layerDepths.map((depth) => buildEdgeLayerKeyframes(depth, faceDown)),
    ]) {
      expect(keyframes.filter((keyframe) => keyframe.offset === 0.5)).toHaveLength(2);
    }
  });

  it('turns a card going face down as a draw played backwards: at p it is where a draw is at 1 - p, faces swapped', () => {
    const upWindow = buildEdgeWindowKeyframes(faceUp).window;
    const downWindow = buildEdgeWindowKeyframes(faceDown).window;
    for (const progress of INSTANTS) {
      const at = `at ${progress}`;
      const backwards = 1 - progress;
      const down = interpolate(buildFaceKeyframes(progress < 0.5 ? 'start' : 'end', faceDown), progress);
      const up = interpolate(buildFaceKeyframes(progress < 0.5 ? 'end' : 'start', faceUp), backwards);
      expect(down.translateX, at).toBeCloseTo(up.translateX, 3);
      expect(down.scaleX, at).toBeCloseTo(up.scaleX, 3);
      // Every edge layer covers the same box. Its drawing is mirrored where
      // the draw's is not, and the other way round: each takes the outline of
      // the face it leaves with, which is the other face for the draw.
      for (const depth of faceDown.layerDepths) {
        const downLayer = interpolate(buildEdgeLayerKeyframes(depth, faceDown), progress);
        const upLayer = interpolate(buildEdgeLayerKeyframes(depth, faceUp), backwards);
        expect(downLayer.translateX, `${at}, layer at ${depth}`).toBeCloseTo(upLayer.translateX, 3);
        expect(Math.abs(downLayer.scaleX), `${at}, layer at ${depth}`).toBeCloseTo(Math.abs(upLayer.scaleX), 3);
        expect(Math.sign(downLayer.scaleX), `${at}, layer at ${depth}`).toBe(-Math.sign(upLayer.scaleX));
      }
      expect(interpolate(downWindow, progress).translateX, `${at}, edge window`).toBeCloseTo(
        interpolate(upWindow, backwards).translateX,
        3,
      );
    }
  });

  it('draws the edge layers upright while the start face shows and mirrored while the end face does, either way', () => {
    for (const progress of INSTANTS) {
      expect(poseAt(faceDown, progress).backMirrored, `at ${progress}`).toBe(progress > 0.5);
      expect(poseAt(faceUp, progress).backMirrored, `at ${progress}`).toBe(progress > 0.5);
    }
  });

  it('keeps the edge window on the side of the slab: beside the card on that side even while it is still flat', () => {
    // A card turning face down shows its side on the right first: the window
    // starts right of the card and ends left of it — never sweeping across
    // the see-through face in between.
    expect(edgeWindowOffset(faceDown, { face: 'start', phiDeg: 0 })).toBe(cardWidth);
    expect(edgeWindowOffset(faceDown, { face: 'end', phiDeg: 0 })).toBe(-cardWidth);
    expect(edgeWindowOffset(faceUp, { face: 'start', phiDeg: 0 })).toBe(-cardWidth);
    expect(edgeWindowOffset(faceUp, { face: 'end', phiDeg: 0 })).toBe(cardWidth);
    for (let i = 0; i <= 200; i++) {
      const progress = i / 200;
      if (progress === 0.5) continue;
      const x = interpolate(buildEdgeWindowKeyframes(faceDown).window, progress).translateX;
      expect(Math.sign(x), `at ${progress}`).toBe(progress < 0.5 ? 1 : -1);
    }
    // Edge-on, by hand: (1.5 + 1)·sin(-90°) + 35·(1 + cos 90°) = 32.5, i.e. the
    // window's left edge at -2.5 when the face (zero-width there) is at -1.5:
    // one pixel under the face, on the face's right this time.
    const edgeOn = edgeWindowOffset(faceDown, { face: 'start', phiDeg: -90 });
    expect(edgeOn).toBeCloseTo(32.5, 10);
    expect(-thickness / 2 - (edgeOn - cardWidth / 2)).toBeCloseTo(EDGE_WINDOW_OVERLAP, 10);
  });

  it('casts the same shadow either way: the silhouette is centred and as wide', () => {
    expect(buildShadowKeyframes(faceDown)).toEqual(buildShadowKeyframes(faceUp));
  });

  it('leaves a card turning face up as it was: the turn it gets when none is given', () => {
    // Printed before the turn existed: at the first keyframe of the hold, the
    // start face, the edge layer nearest the face and the edge window of a
    // 3px slab. Turning face down, they move the other way by as much.
    const entry = sampleFlip().findIndex((sample) => sample.phiDeg === FLIP_MAX_EDGE_ON_DEG);
    const pinned = (slab: typeof faceUp) => [
      buildFaceKeyframes('start', slab)[entry].transform,
      buildEdgeLayerKeyframes(0.5, slab)[entry].transform,
      buildEdgeWindowKeyframes(slab).window[entry].transform,
    ];
    expect(pinned(faceUp)).toEqual([
      'translateX(1.4998px) scaleX(0.0175)',
      'translateX(0.9998px) scaleX(0.0317)',
      'translateX(-33.1112px) scaleX(1)',
    ]);
    expect(pinned(faceDown)).toEqual([
      'translateX(-1.4998px) scaleX(0.0175)',
      'translateX(-0.9998px) scaleX(0.0317)',
      'translateX(33.1112px) scaleX(1)',
    ]);
  });
});

describe('sampling error', () => {
  // The surges are where a straight line between two keyframes strays most:
  // the face is still wide there and turning at 1.76 × its mean speed.
  //
  // "Within 0.25px of the exact pose" can be read on where each edge is or on
  // how wide each piece is. The two edges of a piece stray in opposite
  // directions, so a width is off by twice what an edge is, and it is the
  // width — of the faces, of the silhouette, of the shadow — that is seen.
  // The count is derived for widths: the reading that satisfies both.

  it('keeps the width of every piece within 0.25px of the exact pose on a 70px card', () => {
    for (const thickness of [2, 3, 4]) {
      const { edge, width } = worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, thickness);
      expect(width).toBeLessThan(0.25);
      expect(edge).toBeLessThan(0.125);
    }
    // Measured for the thickest slab: widths 0.188px, edges 0.094px.
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, 4).width).toBeCloseTo(0.188, 2);
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, 4).edge).toBeCloseTo(0.094, 2);
    // …and so on the smaller card, whose pieces move less.
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 46, 2).width).toBeLessThan(0.25);
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 46, 3).width).toBeLessThan(0.25);
  });

  it('measures the same thing through the builders and through the samples', () => {
    // The shadow, only measured through the builders, is never the worst piece.
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, 4, DOUBLE_SURGE_MID_SPEED)).toEqual(
      worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, 4),
    );
  });

  it('is the same on a card turning face down, whose every pose is mirrored', () => {
    for (const thickness of [2, 3, 4]) {
      expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, thickness, undefined, -1)).toEqual(
        worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, thickness),
      );
    }
  });

  it('holds wherever the mid speed is set between a full stop and no slowdown', () => {
    // Worst at a full stop (0.24px): the less the card turns in the middle,
    // the harder it has to surge on either side.
    for (const mid of [0, 0.25, 0.5, 1, 1.5, 2]) {
      expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES, 70, 4, mid).width).toBeLessThan(0.25);
    }
  });

  it('needs that many samples', () => {
    // Two fewer no longer hold over the whole range of the mid speed (0.27px at a full stop)…
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES - 2, 70, 4, 0).width).toBeGreaterThan(0.25);
    // …and six fewer do not hold at the decided one (0.26px).
    expect(worstSamplingError(FLIP_KEYFRAME_SAMPLES - 6, 70, 4).width).toBeGreaterThan(0.25);
  });

  it('would settle for fewer if only the edges were bounded', () => {
    // 28 steps keep every edge within 0.17px and still leave widths 0.34px
    // off: a bound read on edges is half as strict as it sounds.
    const { edge, width } = worstSamplingError(28, 70, 4);
    expect(edge).toBeLessThan(0.25);
    expect(edge).toBeCloseTo(0.17, 2);
    expect(width).toBeGreaterThan(0.25);
    expect(width).toBeCloseTo(0.34, 2);
  });
});
