/**
 * Geometry and tempo of the flying-card flip (see `AnimatedCard`).
 *
 * A flying card that changes side is a *slab*: the visible face plus a few
 * card-shaped, edge-coloured layers stacked behind it. Nothing here is 3D.
 * The projection is flat (no perspective), and under a flat projection
 * `rotateY(φ) translateZ(z)` is exactly the 2D transform
 * `translateX(z·sin φ) scaleX(cos φ)` — so every piece gets a plain 2D
 * transform and the slab's silhouette at flip angle θ is
 * `W·|cos θ| + t·|sin θ|`: it narrows to the thickness `t`, never to nothing.
 *
 * An edge layer is not a sheet at one depth but the solid between its depth
 * and the face (see {@link edgeLayerTransform}): sheets one pixel apart turn
 * into a comb near edge-on.
 *
 * The Web Animations API has no function easing, so the tempo curve is
 * sampled into keyframes here. Everything in this module is pure; the
 * component only reads tokens, calls these builders and starts the animations.
 */

/**
 * How fast the card turns at mid-flip — the instant it is edge-on — as a
 * multiple of its mean speed over the flip. This is the knob of
 * {@link doubleSurge}: 0 would be a full stop on the edge, 2 no slowdown at
 * all. At 0.5 the card turns at half its mean speed while it is edge-on, so
 * its thickness is seen, and it never stands still.
 */
export const DOUBLE_SURGE_MID_SPEED = 0.5;

/** The flip lasts this share of the flight… */
export const FLIP_WINDOW_FRACTION = 0.4;
/**
 * …but never less than this many milliseconds, unless the flight itself is
 * shorter. A flight lasts 300 to 800ms depending on how far the card goes,
 * and 40 % of the shortest one is 120ms: at 60 Hz the card was then narrower
 * than 15 % of its width for a single frame, the edge-on one, and its edge
 * went by unseen. With 240ms a 300ms flight is that narrow for three frames,
 * and every flight for at least two (see {@link flipWindowFor}).
 */
export const FLIP_MIN_DURATION_MS = 240;

/** When the flip happens inside a flight: what every piece of the slab is animated with. */
export interface FlipWindow {
  /** Milliseconds from take-off to the start of the flip. */
  delay: number;
  /** How long the flip lasts, in milliseconds. */
  duration: number;
}

/**
 * The flip of a flight that lasts `flightDurationMs`: {@link FLIP_WINDOW_FRACTION}
 * of the flight, at least {@link FLIP_MIN_DURATION_MS}, never longer than the
 * flight, and always centred on it — so the card is edge-on, and changes
 * face, exactly half-way whatever the duration.
 *
 * | flight | flip starts | flip lasts | share of the flight |
 * | ------ | ----------- | ---------- | ------------------- |
 * | 300ms  | 30ms        | 240ms      | 10 % to 90 %        |
 * | 400ms  | 80ms        | 240ms      | 20 % to 80 %        |
 * | 500ms  | 130ms       | 240ms      | 26 % to 74 %        |
 * | 600ms  | 180ms       | 240ms      | 30 % to 70 %        |
 * | 800ms  | 240ms       | 320ms      | 30 % to 70 %        |
 *
 * The two rules meet at 600ms, so nothing jumps there, and from 600ms up the
 * flip is 30 % to 70 % of the flight. What the minimum is for: the face is
 * narrower than 30 % of the card for 25.6 % of the flip and narrower than
 * 15 % for 15.8 % of it (see {@link doubleSurge}) — 61ms and 38ms of a 240ms
 * flip, where a 120ms flip left 31ms and 19ms. A flight is dated on a frame,
 * so a screen shows a given duration in the same frames every time: at 60 Hz
 * a 300ms flight puts a frame on edge-on and shows the face at 34, 13, 2, 13
 * and 34 % of the card, where a 120ms flip showed 34, 2 and 34 % — three
 * frames under 15 % instead of one. 38ms is more than two frame periods
 * (33.3ms), so at 60 Hz every flight shows the face under 15 % for at least
 * two frames, whatever its phase: two to three frames under 15 % and three to
 * four under 30 % on the flights the minimum reaches. Two frames at any phase
 * take a flip of more than 211ms, but 212ms would be a knife edge: a 300ms
 * flight would show the frames either side of edge-on at 14.9 % of the card,
 * a hair under the line. At 240ms they are at 13 %.
 *
 * A flight shorter than the minimum is all flip (`delay` 0). A duration that
 * is not a positive, finite number has no flip at all (`delay` 0, `duration`
 * 0): the pieces then jump straight to the pose they land in, and nothing
 * here can hand `NaN` or `Infinity` to `Element.animate`, which throws on
 * them.
 *
 * Every piece of a flipping card must take its timing from ONE call of this:
 * pieces timed apart would come apart on screen.
 */
export const flipWindowFor = (flightDurationMs: number): FlipWindow => {
  if (!Number.isFinite(flightDurationMs) || flightDurationMs <= 0) return { delay: 0, duration: 0 };
  const duration = Math.min(flightDurationMs, Math.max(FLIP_WINDOW_FRACTION * flightDurationMs, FLIP_MIN_DURATION_MS));
  return { delay: (flightDurationMs - duration) / 2, duration };
};

/**
 * A face is never rendered exactly edge-on: it has zero width at 90°, and
 * Safari 17.x culled elements rotated by exactly 90°. At 89° the slab is
 * still `W·0.0175 + t` wide. The curve is within a degree of edge-on for
 * 2.2 % of the flip, around its middle; the pose is held at ±89° for that
 * long: 5ms of the shortest flip, 7ms of the longest.
 */
export const FLIP_MAX_EDGE_ON_DEG = 89;

/**
 * Number of equal steps the flip window is cut into. Keyframes are joined by
 * straight lines, so this bounds how far a piece can stray from the exact
 * pose. The bound is 0.25px on a 70px card with the thickest slab, and it is
 * read the strict way: on the *width* of every piece — so on the silhouette
 * and on the shadow too — not only on where each edge is. The two edges of a
 * piece stray in opposite directions, so a width is off by twice what an edge
 * is. The error is largest under the two surges, where the face is still wide
 * and turning fastest (around 30° from flat):
 *
 * - 38 steps: widths within 0.19px (edges 0.09px) at the decided mid speed,
 *   and within 0.24px wherever {@link DOUBLE_SURGE_MID_SPEED} is set between
 *   0 and 2 — it can be tuned without coming back here;
 * - 36 steps: 0.27px at a mid speed of 0;
 * - 34 steps: 0.23px at the decided mid speed, 0.29px at a mid speed of 0;
 * - 32 steps: 0.26px at the decided mid speed;
 * - 28 steps: every edge within 0.17px, but widths off by 0.34px.
 *
 * Must be even so that 0.5 — the edge-on instant — is a sample.
 */
export const FLIP_KEYFRAME_SAMPLES = 38;

/**
 * Edge layers the component mounts. The thickness token is only known once the
 * card is in the DOM, so the layer count cannot depend on it: this many are
 * always rendered and the ones a thinner slab does not need stay collapsed.
 */
export const MAX_SLAB_EDGE_LAYERS = 6;

export type FlipFace = 'start' | 'end';

/**
 * Which way a card turns over, as the sign every angle φ of its flip is given.
 *
 * - `1`, a card turning face up (a draw, the AI's plays and discards): its
 *   left edge comes toward the viewer. The side of the slab shows on the left
 *   of the face it leaves with, then on the right of the face it lands on.
 * - `-1`, a card turning face down (a Retrait card a Remélange pours back into
 *   the Pioche): the exact time-reverse of a draw. Its right edge comes toward
 *   the viewer, and the side shows on the right first, then on the left.
 *
 * A Retrait card flies left to the Pioche on the desktop board, a tablet and
 * a phone in landscape: turning this way it rolls with its travel, its
 * trailing edge passing over its leading one, where the other way it would
 * lift its leading edge and turn against it. On a phone in portrait it flies
 * straight up, and either way looks the same.
 */
export type FlipTurn = 1 | -1;

/** The way a flight from a face that is `sourceRevealed` to one that is `targetRevealed` turns (see {@link FlipTurn}). */
export const flipTurnFor = (sourceRevealed: boolean, targetRevealed: boolean): FlipTurn =>
  sourceRevealed && !targetRevealed ? -1 : 1;

/**
 * Which face is showing and its signed angle. Turning face up (see
 * {@link FlipTurn}), `0…89` for the start face and `-89…0` for the end face;
 * turning face down, the same angles negated.
 */
export interface FlipPose {
  face: FlipFace;
  phiDeg: number;
}

export interface FlipSample extends FlipPose {
  /** Position inside the flip window, 0…1. */
  offset: number;
}

/**
 * Structurally a WAAPI `Keyframe`, narrowed to what the flip animates. A type
 * alias on purpose: an interface has no implicit index signature, so it would
 * not be assignable to `Keyframe`.
 */
export type FlipKeyframe = {
  offset: number;
  transform: string;
};

/** A collapsed piece. Same function list as a posed piece, so interpolation stays per-function. */
export const HIDDEN_PIECE_TRANSFORM = 'translateX(0px) scaleX(0)';

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Four decimals is under 0.002px on a 70px card, and it keeps `-0` and exponents out of the CSS. */
const round4 = (value: number): number => {
  const rounded = Math.round(value * 10000) / 10000;
  return rounded === 0 ? 0 : rounded;
};

/**
 * The flip's tempo: one continuous curve from 0 to 1 made of two surges, one
 * per half of the flip, with a slowdown between them.
 *
 * What it is for: the card is edge-on exactly half-way, and that is where its
 * thickness shows. So it turns away from flat in a first surge, slows down
 * while it is on its edge — it slows, it does not stop — and surges again to
 * lie flat on its other side.
 *
 * The speed is `b·(1 - cos 2πt) + (1 - b)·(1 - cos 4πt)` with `b = mid / 2`:
 * a blend of one hump over the whole flip and one hump per half. It is
 * - 0 at both ends (the card leaves flat and lands flat softly);
 * - `mid` at t = 0.5, as a multiple of the mean speed, which is 1;
 * - never negative for `mid` between 0 and 2, so the card never turns back.
 *
 * With the decided {@link DOUBLE_SURGE_MID_SPEED} of 0.5 the two surges peak
 * at 1.76 × the mean, at t ≈ 0.263 and 0.737, and the face is narrower than
 * 15 % of the card for 15.8 % of the flip (at 60 Hz, two or three frames of the
 * shortest flip, three or four of the longest — see {@link flipWindowFor}).
 * A lower mid speed would widen that stretch too, but the mid speed is a
 * product decision, not a knob to tune for a frame count: how many frames
 * show the edge is the flip's duration's business. The middle
 * is the slowest point between the surges only while `mid` is under 1.6.
 *
 * This is the one place the mid speed gets its default. The helpers below
 * hand their own optional `mid` on untouched, so the constant reaches the
 * component through here and nowhere else.
 */
export const doubleSurge = (t: number, mid: number = DOUBLE_SURGE_MID_SPEED): number => {
  const b = mid / 2;
  return t - (b * Math.sin(2 * Math.PI * t)) / (2 * Math.PI) - ((1 - b) * Math.sin(4 * Math.PI * t)) / (4 * Math.PI);
};

/**
 * Flip angle θ in degrees (0 = start face flat, 90 = edge-on, 180 = end face
 * flat) at `progress` 0…1. `mid` is handed on to {@link doubleSurge}, which
 * holds its default; the component never passes it.
 */
export const flipAngleAt = (progress: number, mid?: number): number => {
  if (progress <= 0) return 0;
  if (progress >= 1) return 180;
  return 180 * doubleSurge(progress, mid);
};

/**
 * The pose at `progress`: the start face turns away from 0° up to the clamp,
 * then the end face unfolds from the opposite side (`θ - 180`, so `-89° → 0°`).
 * The edge-on instant itself belongs to the end face. `mid` is handed on to
 * {@link doubleSurge}.
 */
export const flipPoseAt = (progress: number, mid?: number): FlipPose => {
  const theta = flipAngleAt(progress, mid);
  return progress < 0.5
    ? { face: 'start', phiDeg: Math.min(theta, FLIP_MAX_EDGE_ON_DEG) }
    : { face: 'end', phiDeg: Math.max(theta - 180, -FLIP_MAX_EDGE_ON_DEG) };
};

/** Projected width of a `cardWidth` × `thickness` slab turned by `angleDeg`. */
export const slabSilhouetteWidth = (cardWidth: number, thickness: number, angleDeg: number): number => {
  const angle = toRadians(angleDeg);
  return cardWidth * Math.abs(Math.cos(angle)) + thickness * Math.abs(Math.sin(angle));
};

/**
 * Depths the edge layers start at, front to back. The face sits at `+t/2`;
 * `N = round(t)` layers (at least one, so the slab always has a back) start in
 * equal steps down to `-t/2`. Each fills the slab from its depth up to the
 * face, so the last one alone is the whole silhouette and the ones nearer the
 * face are steps inside it — invisible in one colour, the strata of the edge
 * if a theme colours them apart.
 */
export const slabLayerDepths = (thickness: number, maxLayers: number = MAX_SLAB_EDGE_LAYERS): number[] => {
  if (!(thickness > 0) || maxLayers < 1) return [];
  const count = Math.min(Math.max(Math.round(thickness), 1), Math.floor(maxLayers));
  return Array.from({ length: count }, (_, index) => thickness / 2 - ((index + 1) * thickness) / count);
};

/**
 * Everything the keyframe builders need to know about one flying card. Build
 * it with {@link describeSlab}, so that the layers always belong to the card
 * they are scaled against.
 */
export interface Slab {
  /** Card width in px (`--card-width`). */
  cardWidth: number;
  /** Slab thickness in px (`--card-thickness`). */
  thickness: number;
  /** Depth each edge layer starts at, front to back (see {@link slabLayerDepths}). */
  layerDepths: number[];
  /** Which way the card turns over: every keyframe builder follows it (see {@link FlipTurn}). */
  turn: FlipTurn;
}

/** `turn` defaults to a card turning face up, `maxLayers` to the layers the component mounts. */
export const describeSlab = (
  cardWidth: number,
  thickness: number,
  { turn = 1, maxLayers = MAX_SLAB_EDGE_LAYERS }: { turn?: FlipTurn; maxLayers?: number } = {},
): Slab => ({
  cardWidth,
  thickness,
  layerDepths: slabLayerDepths(thickness, maxLayers),
  turn,
});

/** Inverse of {@link flipAngleAt} on the first half of the flip (the curve never goes backwards). */
const progressAtAngle = (thetaDeg: number, mid?: number): number => {
  let low = 0;
  let high = 0.5;
  for (let step = 0; step < 50; step++) {
    const middle = (low + high) / 2;
    if (flipAngleAt(middle, mid) < thetaDeg) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
};

/**
 * The poses the keyframes are built from, in offset order:
 * - `steps + 1` evenly spaced samples of the curve;
 * - the two instants where the clamp starts and stops holding the angle, so
 *   the short hold at ±89° is exact rather than smeared over a whole step.
 *   The card turns slowly there, so the hold is 2.2 % of the flip: 7ms of
 *   the longest one, less than a frame;
 * - **two** entries at 0.5 — the start face at +89°, then the end face at
 *   -89° — which is what makes the swap across edge-on instantaneous.
 *
 * A card turning face down (`turn` -1, see {@link FlipTurn}) has every angle
 * negated, the clamp and the two entries at 0.5 included: -89° on the start
 * face, then +89° on the end face. Offsets and faces are the same either way.
 *
 * `mid` is the knob of {@link doubleSurge}, handed on to it untouched. It is
 * a parameter so that the sampling can be checked over the whole range of the
 * knob; the component never passes it.
 */
export const sampleFlip = (steps: number = FLIP_KEYFRAME_SAMPLES, mid?: number, turn: FlipTurn = 1): FlipSample[] => {
  const half = Math.max(1, Math.round(steps / 2));
  const clampEntry = progressAtAngle(FLIP_MAX_EDGE_ON_DEG, mid);

  const startSamples: FlipSample[] = [];
  for (let index = 0; index < half; index++) {
    const offset = index / (2 * half);
    if (offset < clampEntry) startSamples.push({ offset, ...flipPoseAt(offset, mid) });
  }
  // The instant the hold begins, at the clamp itself: the bisection that found
  // it stops a hair short, and the hold must not start with a twitch.
  startSamples.push({ offset: clampEntry, face: 'start', phiDeg: FLIP_MAX_EDGE_ON_DEG });

  // The curve is symmetric around the edge-on instant: θ(1 - p) = 180° - θ(p).
  const endSamples: FlipSample[] = [...startSamples]
    .reverse()
    .map(({ offset, phiDeg }) => ({ offset: 1 - offset, face: 'end', phiDeg: phiDeg === 0 ? 0 : -phiDeg }));

  const samples: FlipSample[] = [
    ...startSamples,
    { offset: 0.5, face: 'start', phiDeg: FLIP_MAX_EDGE_ON_DEG },
    { offset: 0.5, face: 'end', phiDeg: -FLIP_MAX_EDGE_ON_DEG },
    ...endSamples,
  ];
  return turn === 1
    ? samples
    : samples.map((sample) => ({ ...sample, phiDeg: sample.phiDeg === 0 ? 0 : -sample.phiDeg }));
};

/** 2D pose of a card-sized sheet lying `depth` px in front of the slab's centre plane: a face. */
export const pieceTransform = (depth: number, phiDeg: number): string => {
  const phi = toRadians(phiDeg);
  return `translateX(${round4(depth * Math.sin(phi))}px) scaleX(${round4(Math.cos(phi))})`;
};

/**
 * 2D pose of the edge layer that starts `depth` px in front of the slab's
 * centre plane: one card-sized box stretched over everything between that
 * depth and the face, i.e. `W·cos φ + (t/2 - depth)·|sin φ|` wide, centred
 * half-way between the two.
 *
 * Why not a sheet at `depth`, like the face (`translateX(depth·sin φ)
 * scaleX(cos φ)`): near edge-on such sheets are about a pixel wide and a pixel
 * apart. On a 46px card they are narrower than the gaps between them, and
 * even where they overlap, three anti-aliased slivers do not add up to a
 * solid — measured in Chrome at 1×, between 52 % and 95 % of the slab was
 * painted, depending on where the card happened to sit on the pixel grid. One
 * box per layer has two edges, whatever the angle and the thickness.
 *
 * While the end `face` shows, the layer is mirrored: a negative `scaleX`, the
 * same box on screen. That half of the flip sees the slab from its other side,
 * and past 90° `rotateY` projects to exactly that, a mirror image. A plain
 * layer looks the same either way. A layer cut like the card — `AnimatedCard`
 * gives the layers the outline of the face the card leaves with — then has
 * its cut where the end face has it, since the back of a card is its front
 * mirrored, whichever way the card turns over.
 */
export const edgeLayerTransform = (
  depth: number,
  { cardWidth, thickness }: Slab,
  phiDeg: number,
  face: FlipFace = 'start',
): string => {
  const phi = toRadians(phiDeg);
  const faceDepth = thickness / 2;
  const centre = ((faceDepth + depth) / 2) * Math.sin(phi);
  // Without a measurable card there is nothing to stretch against: a plain sheet.
  const stretch = cardWidth > 0 ? ((faceDepth - depth) * Math.abs(Math.sin(phi))) / cardWidth : 0;
  const side = face === 'end' ? -1 : 1;
  return `translateX(${round4(centre)}px) scaleX(${round4(side * (Math.cos(phi) + stretch))})`;
};

/**
 * Keyframes of one face. While it is the visible face it rides the front of
 * the slab (`+t/2`); for the other half of the flip it is collapsed.
 */
export const buildFaceKeyframes = (
  face: FlipFace,
  { thickness, turn }: Slab,
  steps: number = FLIP_KEYFRAME_SAMPLES,
): FlipKeyframe[] => {
  const samples = sampleFlip(steps, undefined, turn);
  const visible = samples
    .filter((sample) => sample.face === face)
    .map(({ offset, phiDeg }) => ({ offset, transform: pieceTransform(thickness / 2, phiDeg) }));
  const hiddenAtEdgeOn = { offset: 0.5, transform: HIDDEN_PIECE_TRANSFORM };

  return face === 'start'
    ? [...visible, hiddenAtEdgeOn, { offset: 1, transform: HIDDEN_PIECE_TRANSFORM }]
    : [{ offset: 0, transform: HIDDEN_PIECE_TRANSFORM }, hiddenAtEdgeOn, ...visible];
};

/**
 * Keyframes of the edge layer starting at `depth` (one of `slab.layerDepths`).
 * It follows whichever face is showing, mirrored while the end face does (see
 * {@link edgeLayerTransform}).
 */
export const buildEdgeLayerKeyframes = (
  depth: number,
  slab: Slab,
  steps: number = FLIP_KEYFRAME_SAMPLES,
): FlipKeyframe[] =>
  sampleFlip(steps, undefined, slab.turn).map(({ offset, face, phiDeg }) => ({
    offset,
    transform: edgeLayerTransform(depth, slab, phiDeg, face),
  }));

/**
 * Keyframes of the flight shadow: a card-sized box squeezed to the slab's
 * silhouette. The silhouette is centred on the card and as wide whichever way
 * the card turns, so the shadow is the same for both (see {@link FlipTurn}).
 */
export const buildShadowKeyframes = (
  { cardWidth, thickness, turn }: Slab,
  steps: number = FLIP_KEYFRAME_SAMPLES,
): FlipKeyframe[] =>
  sampleFlip(steps, undefined, turn).map(({ offset, phiDeg }) => ({
    offset,
    transform: `translateX(0px) scaleX(${
      cardWidth > 0 ? round4(slabSilhouetteWidth(cardWidth, thickness, phiDeg) / cardWidth) : 1
    })`,
  }));

/**
 * How far, in px at edge-on, the edge window reaches under the visible face.
 * Two anti-aliased edges that merely abut leave a hairline of board between
 * them; overlapping them does not. Scaled by `|sin φ|`, so it is nil when the
 * card is flat.
 */
export const EDGE_WINDOW_OVERLAP = 1;

/**
 * Where the edge window sits (px from the card centre, for a card-sized box).
 *
 * The edge layers are card-shaped and lie *behind* the visible face, which is
 * invisible as long as that face is opaque. A translucent face (glass) shows
 * them through. Such a theme clips the layers to a window that slides along
 * the trailing edge of the visible face — the side the slab's edge shows on —
 * so that only what is beside the face is painted. A card turning face up has
 * it left of the start face in the first half and right of the end face in the
 * second; a card turning face down the other way round (see {@link FlipTurn}).
 * The side is the slab's `turn`, not the sign of `phiDeg`: the window must
 * already be on its side when the card is still flat, at 0°.
 */
export const edgeWindowOffset = ({ cardWidth, thickness, turn }: Slab, { face, phiDeg }: FlipPose): number => {
  const phi = toRadians(phiDeg);
  const side = (face === 'start' ? -1 : 1) * turn;
  return (thickness / 2 + EDGE_WINDOW_OVERLAP) * Math.sin(phi) + side * (cardWidth / 2) * (1 + Math.cos(phi));
};

/**
 * Keyframes of the edge window and of the stack of layers inside it. The stack
 * moves by exactly the opposite amount, so the layers stay where
 * {@link buildEdgeLayerKeyframes} puts them: the window changes what is
 * clipped, never where anything is.
 */
export const buildEdgeWindowKeyframes = (
  slab: Slab,
  steps: number = FLIP_KEYFRAME_SAMPLES,
): { window: FlipKeyframe[]; stack: FlipKeyframe[] } => {
  const offsets = sampleFlip(steps, undefined, slab.turn).map((sample) => ({
    offset: sample.offset,
    x: round4(edgeWindowOffset(slab, sample)),
  }));
  return {
    window: offsets.map(({ offset, x }) => ({ offset, transform: `translateX(${x}px) scaleX(1)` })),
    stack: offsets.map(({ offset, x }) => ({ offset, transform: `translateX(${-x}px) scaleX(1)` })),
  };
};

/**
 * The flying root's transform at one end of its travel. The root's origin is
 * its centre, so a scale shrinks or grows the card about the point it flies
 * to. A scale is written only when either end of the flight has one, and then
 * at both ends, so that the two keyframes list the same functions and
 * interpolate function by function.
 */
export const flightTransform = (
  x: number,
  y: number,
  angleDeg: number,
  scale: number | undefined,
  otherEndScale: number | undefined,
): string => {
  const base = `translate(${x}px, ${y}px) rotateZ(${angleDeg}deg)`;
  const isScaled = (scale ?? 1) !== 1 || (otherEndScale ?? 1) !== 1;
  return isScaled ? `${base} scale(${scale ?? 1})` : base;
};
