import type React from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '@/components/Card';
import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import { useCardAnimation } from '@/contexts/useCardAnimation';
import {
  MAX_SLAB_EDGE_LAYERS,
  buildEdgeLayerKeyframes,
  buildEdgeWindowKeyframes,
  buildFaceKeyframes,
  buildShadowKeyframes,
  describeSlab,
  flightTransform,
  flipTurnFor,
  flipWindowFor,
} from '@/utils/cardFlip';
import type { FlipKeyframe } from '@/utils/cardFlip';

interface AnimatedCardProps {
  animation: CardAnimationData;
}

// The slab's thickness is a CSS token, readable only once the card is in the
// DOM — too late to decide how many edge layers to render. A fixed number is
// mounted instead; the ones a thinner slab does not use are never animated,
// and are taken out of the layout before the first frame (see the flip).
const EDGE_LAYER_SLOTS = Array.from({ length: MAX_SLAB_EDGE_LAYERS }, (_, slot) => slot);

export const AnimatedCard: React.FC<AnimatedCardProps> = ({ animation }) => {
  const { activeAnimations, removeAnimation, markAnimationStarted } = useCardAnimation();
  const rootRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const startFaceRef = useRef<HTMLDivElement>(null);
  const endFaceRef = useRef<HTMLDivElement>(null);
  const edgeWindowRef = useRef<HTMLDivElement>(null);
  const edgeStackRef = useRef<HTMLDivElement>(null);
  // Edge layers in DOM order, i.e. back to front.
  const edgeLayerRefs = useRef<(HTMLDivElement | null)[]>([]);

  // For draw animations, portal into the destination hand-area so the in-flight
  // card shares its stacking context. Without this, .player-area's
  // `isolation: isolate` traps the global animation layer (z=1000) below the
  // hand cards' parent context, but the animated card still floats above
  // siblings in the same stacking trap — producing the visible z-snap when the
  // card lands and the real card mounts at its lower slot z-index.
  const portalTarget = useMemo<HTMLElement | null>(() => {
    if (animation.animationType !== 'draw') return null;
    // Not into a compact seat summary: its cards are zoomed, and a card
    // portaled there would be zoomed again on top of its own flight scale.
    // Nothing in that small fan needs the shared stacking context either.
    return document.querySelector<HTMLElement>(
      `.player-area[data-player-index="${animation.sourceInfo.playerIndex}"]:not(.seat-summary) .hand-area.overlap-hand`,
    );
  }, [animation.animationType, animation.sourceInfo.playerIndex]);
  // Card is invisible during the initial delay — same UX as before
  const [delayElapsed, setDelayElapsed] = useState(animation.initialDelay === 0);
  // A card dealt from the reshuffled Pioche also waits for the Pioche to be
  // done: every Retrait card landed and the shuffle over. Its delay says when
  // that is due, but the Remélange runs late under load, and the shuffle waits
  // for the last card (see `TimedMarker`). Once the card has started it flies
  // on whatever else starts.
  const waitsForThePioche =
    animation.afterReshuffle === true &&
    !animation.hasStarted &&
    activeAnimations.some((other) => other.animationType === 'reshuffle' || other.animationType === 'shuffle');
  // From the moment the Pioche is free, such a card still keeps its place in
  // the refill's stagger: it leaves `afterReshuffleDelay` after that moment.
  // Without this, every card held back would leave in the same frame.
  const delayOnceThePiocheIsFree = animation.afterReshuffleDelay ?? 0;
  const [keptItsPlace, setKeptItsPlace] = useState(delayOnceThePiocheIsFree === 0);
  const isVisible = delayElapsed && keptItsPlace && !waitsForThePioche;
  // A card that changes side in flight is rendered as a slab: both faces are
  // mounted for the whole flight, with edge layers behind them, and WAAPI
  // alone decides what shows. No React state changes while the card flies.
  const needsFlip = animation.sourceRevealed !== animation.targetRevealed;

  // Effect 1: wait out the initial delay before showing the card.
  // `animation.initialDelay` is fixed for this card's lifetime (the parent mounts
  // a fresh AnimatedCard per animation.id), so this runs exactly once on mount.
  useEffect(() => {
    if (animation.initialDelay === 0) return;
    const timeout = setTimeout(() => setDelayElapsed(true), animation.initialDelay);
    return () => clearTimeout(timeout);
  }, [animation.initialDelay]);

  // Effect 1b: a card dealt from the reshuffled Pioche counts its place in the
  // stagger from when the Pioche is free. On time, that is when its delay
  // ends anyway; late, the cards leave one stagger apart from then on.
  useEffect(() => {
    if (keptItsPlace || waitsForThePioche) return;
    const timeout = setTimeout(() => setKeptItsPlace(true), delayOnceThePiocheIsFree);
    return () => clearTimeout(timeout);
  }, [keptItsPlace, waitsForThePioche, delayOnceThePiocheIsFree]);

  // Effect 2 must run exactly once — when the card becomes visible — and must not
  // restart mid-flight. But `markAnimationStarted` swaps in a new `animation`
  // object (hasStarted: true) while the card is animating, so depending on
  // `animation` directly would re-run the effect and restart WAAPI. Read the
  // latest inputs through a ref instead, keeping `isVisible` as the only trigger.
  const effectInputsRef = useRef({ animation, needsFlip, portalTarget, markAnimationStarted, removeAnimation });
  // Sync in a layout effect rather than during render (react-hooks/refs). It is
  // declared before the WAAPI effect below, so on any commit it runs first and
  // that effect always sees fresh inputs.
  useLayoutEffect(() => {
    effectInputsRef.current = { animation, needsFlip, portalTarget, markAnimationStarted, removeAnimation };
  });

  // Effect 2: start WAAPI once the card element is actually in the DOM.
  // useLayoutEffect fires synchronously after React commits the render, so
  // rootRef.current is guaranteed to be set here — even for delayed cards.
  useLayoutEffect(() => {
    if (!isVisible) return;

    const { animation, needsFlip, portalTarget, markAnimationStarted, removeAnimation } = effectInputsRef.current;

    markAnimationStarted(animation.id);

    const el = rootRef.current;
    if (!el) return;

    const style = getComputedStyle(el);
    const cardW = parseFloat(style.getPropertyValue('--card-width')) || 0;
    const cardH = parseFloat(style.getPropertyValue('--card-height')) || 0;
    // The slab's thickness is a plain px token like the card size. All three
    // are read here, before anything below writes a style: reading them later
    // would cost a second style recalculation.
    const thickness = parseFloat(style.getPropertyValue('--card-thickness')) || 0;
    // So is the outline of the face the card leaves with, which a theme that
    // cuts its cards (origami) gives the side of the slab as well.
    const startCard = needsFlip ? startFaceRef.current?.firstElementChild : null;
    const startOutline = startCard ? getComputedStyle(startCard).clipPath : '';
    const halfW = cardW / 2;
    const halfH = cardH / 2;

    const startAngle = animation.startAngleDeg ?? 0;
    const endAngle = animation.endAngleDeg ?? 0;
    // When portaled inside the hand-area (position: relative), the card's
    // absolute children are positioned relative to it — so subtract its
    // viewport offset so the same viewport coordinates resolve correctly.
    const offsetRect = portalTarget?.getBoundingClientRect();
    const offX = offsetRect?.left ?? 0;
    const offY = offsetRect?.top ?? 0;
    const sx = animation.startPosition.x - halfW - offX;
    const sy = animation.startPosition.y - halfH - offY;
    const ex = animation.endPosition.x - halfW - offX;
    const ey = animation.endPosition.y - halfH - offY;

    // A card leaving or reaching a compact seat changes size on the way
    // (`flightTransform`); every other flight keeps its two-function transform.
    const startTransform = flightTransform(sx, sy, startAngle, animation.startScale, animation.endScale);
    const endTransform = flightTransform(ex, ey, endAngle, animation.endScale, animation.startScale);

    // Pin the card at startPosition before WAAPI fires so it's never at 0,0
    el.style.transform = startTransform;

    const { duration } = animation;

    // Guard for environments without WAAPI (e.g. jsdom in unit tests). The
    // card then keeps its start face for the whole flight: the end face and
    // the edge layers stay collapsed by their base style.
    if (typeof el.animate !== 'function') {
      markAnimationStarted(animation.id);
      const fallback = setTimeout(() => removeAnimation(animation.id), duration);
      return () => clearTimeout(fallback);
    }

    // Main travel animation — no two-frame dance; WAAPI handles timing precisely
    const travelAnim = el.animate([{ transform: startTransform }, { transform: endTransform }], {
      duration,
      easing: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
      fill: 'forwards',
    });

    // Remove from context once travel completes — no setTimeout guess needed.
    // Removal follows the travel only, so everything below must be over by
    // `duration` (the flip is centred on the flight and never longer than it)
    // and is cancelled with it.
    travelAnim.finished.then(() => removeAnimation(animation.id)).catch(() => {});

    const animations: Animation[] = [travelAnim];

    // Flip: one animation per piece of the slab, all spanning the same window
    // in the middle of the flight. The window, the tempo curve and the 2D
    // geometry live in utils/cardFlip.ts; the keyframes are that curve
    // sampled, joined linearly.
    // There is no 3D anywhere (no perspective, preserve-3d or backface-
    // visibility): the `filter` on the flying `.card` would flatten it anyway.
    if (needsFlip) {
      // A card turning face down (a Retrait card) turns the other way from one
      // turning face up: the time-reverse of a draw. The slab carries that
      // turn to every builder below, so no piece can turn on its own.
      const slab = describeSlab(cardW, thickness, {
        turn: flipTurnFor(animation.sourceRevealed, animation.targetRevealed),
      });
      // When the flip starts and how long it lasts is worked out once, from
      // the flight's duration, and `animatePiece` is the only way a piece gets
      // animated: faces, edge layers, shadow, edge window and stack cannot be
      // timed apart. Do not give a piece a delay or a duration of its own.
      const flipTiming = { ...flipWindowFor(duration), easing: 'linear' };
      const animatePiece = (piece: HTMLElement, keyframes: FlipKeyframe[], fill: FillMode) => {
        animations.push(piece.animate(keyframes, { ...flipTiming, fill }));
      };
      // Every piece of the slab is rendered whenever the card changes side
      // (see the render below), and this runs once the card is in the DOM:
      // none of these refs can be empty here.

      // Faces and shadow hold their flat pose before and after the window.
      animatePiece(shadowRef.current!, buildShadowKeyframes(slab), 'both');
      animatePiece(startFaceRef.current!, buildFaceKeyframes('start', slab), 'both');
      animatePiece(endFaceRef.current!, buildFaceKeyframes('end', slab), 'both');
      // Edge layers do not fill: outside the window they fall back to their
      // collapsed base style, so nothing sits behind a translucent face
      // (glass) while the card is simply travelling.
      const depthsBackToFront = [...slab.layerDepths].reverse();
      // A card cut by its theme (origami cuts a corner off, the back's
      // mirrored from the front's) is cut through its whole thickness: the
      // layers take the outline of the face the card leaves with, and their
      // keyframes mirror them while the other face shows. So the side is cut
      // where the visible face is, whichever way the card turns over — one
      // fixed shape on the layers was right for one way only.
      const cutsTheSide = Boolean(startOutline) && startOutline !== 'none';
      depthsBackToFront.forEach((depth, slot) => {
        const layer = edgeLayerRefs.current[slot]!;
        if (cutsTheSide) layer.style.clipPath = startOutline;
        animatePiece(layer, buildEdgeLayerKeyframes(depth, slab), 'none');
      });
      // The slots this slab does not use get no box at all. Collapsed by their
      // base style they were still composited, squashed into a layer of their
      // own beside the animated ones, on every flying card. This runs before
      // the first frame, and every flight mounts slots of its own.
      for (const unused of edgeLayerRefs.current.slice(depthsBackToFront.length)) {
        unused!.style.display = 'none';
      }

      // The layers lie behind the visible face, which only an opaque face
      // hides. A theme whose faces are translucent clips the window they are
      // drawn through (glass does); the window then has to follow the
      // trailing edge of the visible face so that only what is beside the
      // face gets painted. The stack inside moves the opposite way: the
      // layers themselves stay exactly where they are without the clip.
      const edgeWindow = edgeWindowRef.current!;
      const edgeWindowClip = getComputedStyle(edgeWindow).clipPath;
      if (depthsBackToFront.length > 0 && edgeWindowClip && edgeWindowClip !== 'none') {
        const { window: windowKeyframes, stack: stackKeyframes } = buildEdgeWindowKeyframes(slab);
        animatePiece(edgeWindow, windowKeyframes, 'none');
        animatePiece(edgeStackRef.current!, stackKeyframes, 'none');
      }

      // The pieces must share the travel's start time or the flip window
      // drifts against the flight. Animations created in one task do start
      // together in every engine, but that is a habit, not a rule — so once
      // the browser has dated the travel, any piece dated differently is put
      // on the travel's clock.
      //
      // Why not simply assign `document.timeline.currentTime` to all of them
      // up front: between frames that clock stands still at the last frame it
      // produced, however long ago. A start time in the past makes the flight
      // begin that far in — the first painted frame is no longer the start
      // pose — and end that much before the `duration` everyone else waits.
      travelAnim.ready
        .then(() => {
          const startTime = travelAnim.startTime;
          if (startTime === null) return;
          for (const anim of animations) {
            if (anim.startTime !== startTime) anim.startTime = startTime;
          }
        })
        .catch(() => {});
    }

    return () => {
      for (const anim of animations) anim.cancel();
    };
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  // When portaled into the hand-area, use the destination slot index as
  // z-index so the in-flight card stacks naturally with sibling hand cards
  // (slot 4 above slot 3, etc.) — eliminating the z-snap on landing.
  const zIndex = portalTarget ? animation.sourceInfo.index : 1000 - animation.sourceInfo.index;

  const renderFace = (isRevealed: boolean) => (
    <Card
      hint="AnimatedCard"
      card={animation.card}
      isRevealed={isRevealed}
      canBeGrabbed={false}
      className={`animation-${animation.animationType}`}
    />
  );

  // Structure, back to front (DOM order is paint order — nothing is z-indexed):
  //   shadow → edge layers (inside their window) → start face → end face.
  //
  // Every piece is absolutely positioned and explicitly card-sized (see the
  // `animated-card` utility). That is load-bearing: a draw is portaled into
  // the hand-area, where `.card` itself becomes `position: absolute`, so a
  // plain wrapper around it collapses to zero height and takes its
  // transform-origin with it.
  //
  // Do not add anything inside `.card`: themes style its direct children and
  // use both of its pseudo-elements.
  const node = (
    <div
      ref={rootRef}
      className="animated-card"
      style={
        {
          zIndex,
          // `.card`'s own transform (rotate(var(--card-rotate))) is what makes it
          // a containing block for `.card-inner`/`.card-inner-2` (its bordered
          // face layers). Board containers (hand/piles) always set this var, but
          // nothing does inside the animation layer, so it resolves to an
          // invalid `inherit` and the whole transform computes to `none` —
          // `.card` stops being a containing block and the face layers fall
          // back to sizing against this wrapper instead, painting over `.card`'s
          // border. Pin a concrete value so `.card` keeps its own transform.
          '--card-rotate': '0deg',
        } as CSSProperties
      }
    >
      {/* The flight shadow is its own piece because this root never turns: a
          shadow cast by it would keep the full card footprint while the card
          is edge-on. */}
      <div ref={shadowRef} className="animated-card-shadow" />
      {needsFlip && (
        <div ref={edgeWindowRef} className="animated-card-edge-window">
          <div ref={edgeStackRef} className="animated-card-edge-stack">
            {EDGE_LAYER_SLOTS.map((slot) => (
              <div
                key={slot}
                ref={(layer) => {
                  edgeLayerRefs.current[slot] = layer;
                }}
                className="animated-card-edge"
              />
            ))}
          </div>
        </div>
      )}
      {/* `filter` (via the animation-* class on Card's root) forces the browser
          to flatten and re-rasterize its whole subtree every frame. Keep the
          filtered element *inside* the transformed face wrapper, as a
          descendant of the flip rather than an ancestor of it — the other way
          round flashed the card's unstyled white background mid-flip. */}
      {/* A card that leaves face up and turns face down (a Retrait card
          poured back into the Pioche) keeps its revealed face in the DOM for
          the whole flight, collapsed from mid-flight on: that face is kept
          out of the accessibility tree too, or the card would read as its
          value all the way into the Pioche. Such a flight has nothing in the
          tree; the Pioche says where the cards went. */}
      <div
        ref={startFaceRef}
        className="animated-card-face"
        aria-hidden={needsFlip && animation.sourceRevealed ? 'true' : undefined}
      >
        {renderFace(animation.sourceRevealed)}
      </div>
      {/* The face the card lands on is in the DOM for the whole flight but
          collapsed until the card has turned. It is kept out of the
          accessibility tree: a card still flying face-down must not already
          read as the card it is about to reveal. */}
      {needsFlip && (
        <div ref={endFaceRef} className="animated-card-face animated-card-face-end" aria-hidden="true">
          {renderFace(animation.targetRevealed)}
        </div>
      )}
    </div>
  );

  return portalTarget ? createPortal(node, portalTarget) : node;
};
