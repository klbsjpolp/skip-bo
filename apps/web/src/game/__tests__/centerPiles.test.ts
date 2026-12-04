import { describe, expect, it } from 'vitest';

import type { Card } from '@skipbo/game-core';

import type { CardAnimationData } from '@/contexts/CardAnimationContext';
import { getCenterPilesView } from '@/game/centerPiles';

const card = (value: number): Card => ({ value, isSkipBo: false });
const cards = (count: number): Card[] => Array.from({ length: count }, (_, index) => card(index + 1));

let nextId = 0;
const animation = (overrides: Partial<CardAnimationData>): CardAnimationData => ({
  id: `animation-${nextId++}`,
  card: card(1),
  startPosition: { x: 0, y: 0 },
  endPosition: { x: 0, y: 0 },
  animationType: 'draw',
  sourceRevealed: false,
  targetRevealed: false,
  initialDelay: 0,
  duration: 300,
  sourceInfo: { playerIndex: 0, source: 'deck', index: 0 },
  ...overrides,
});

const reshuffleFlight = (retreatIndex: number, hasStarted = false): CardAnimationData =>
  animation({
    animationType: 'reshuffle',
    card: card(retreatIndex + 1),
    hasStarted,
    sourceInfo: { playerIndex: -1, source: 'retreat', index: retreatIndex },
  });

describe('getCenterPilesView', () => {
  it('shows the committed piles when nothing is in flight', () => {
    const view = getCenterPilesView({ deck: cards(7), completedBuildPiles: cards(3) }, []);

    expect(view).toEqual({
      deckCount: 7,
      showDeckBack: true,
      isShuffling: false,
      retreatCount: 3,
      retreatPreviewCards: cards(3),
      retreatPreviewStartIndex: 0,
    });
  });

  it('shows an empty Pioche once it is empty and nothing is being dealt', () => {
    expect(getCenterPilesView({ deck: [], completedBuildPiles: [] }, []).showDeckBack).toBe(false);
    expect(
      getCenterPilesView({ deck: [], completedBuildPiles: [] }, [animation({ animationType: 'draw' })]).showDeckBack,
    ).toBe(true);
  });

  it('keeps the Retrait on its pile until each card leaves, top card first', () => {
    // 3 of 5 Retrait cards still waiting; the top two (indices 4, 3) left.
    const flights = [0, 1, 2, 3, 4].map((index) => reshuffleFlight(index, index >= 3));
    const view = getCenterPilesView({ deck: cards(5), completedBuildPiles: [] }, flights);

    expect(view.retreatCount).toBe(3);
    expect(view.retreatPreviewCards.map((c) => c.value)).toEqual([1, 2, 3]);
    // None has landed yet: the committed Pioche minus the five in the air.
    expect(view.deckCount).toBe(0);
    expect(view.showDeckBack).toBe(false);
  });

  it('fills the Pioche as Retrait cards land and counts the draws still to come', () => {
    // Committed: 12 reshuffled in, 2 already dealt out. 4 still flying, 2 draws to go.
    const flights = [0, 1, 2, 3].map((index) => reshuffleFlight(index, true));
    const postDraws = [0, 1].map(() => animation({ animationType: 'draw', afterReshuffle: true }));
    const view = getCenterPilesView({ deck: cards(10), completedBuildPiles: [] }, [...flights, ...postDraws]);

    expect(view.retreatCount).toBe(0);
    expect(view.deckCount).toBe(8);
    expect(view.showDeckBack).toBe(true);
  });

  it('keeps a draw from the old Pioche in it until the draw leaves', () => {
    // 1 card in the old Pioche, 12 in the Retrait, 3 to draw: committed 10.
    const preDraw = animation({ animationType: 'draw', afterReshuffle: false });
    const flights = Array.from({ length: 12 }, (_, index) => reshuffleFlight(index));
    const postDraws = [0, 1].map(() => animation({ animationType: 'draw', afterReshuffle: true }));
    const view = getCenterPilesView({ deck: cards(10), completedBuildPiles: [] }, [preDraw, ...flights, ...postDraws]);

    expect(view.deckCount).toBe(1);
    expect(
      getCenterPilesView({ deck: cards(10), completedBuildPiles: [] }, [
        { ...preDraw, hasStarted: true },
        ...flights,
        ...postDraws,
      ]).deckCount,
    ).toBe(0);
  });

  it('counts down a plain refill card by card', () => {
    const draws = [true, false, false].map((hasStarted) => animation({ animationType: 'draw', hasStarted }));

    expect(getCenterPilesView({ deck: cards(4), completedBuildPiles: [] }, draws).deckCount).toBe(6);
  });

  it('ignores a not-yet-committed pre-move Retrait while its cards fly', () => {
    // The local draw actor animates before committing: the state still holds
    // the Retrait those very flights carry.
    const flights = [0, 1, 2].map((index) => reshuffleFlight(index));
    const view = getCenterPilesView({ deck: [], completedBuildPiles: cards(3) }, flights);

    expect(view.retreatCount).toBe(3);
    expect(view.retreatPreviewCards).toHaveLength(3);
  });

  it('holds back the cards a completion is still bringing to the Retrait', () => {
    const completions = [0, 1].map(() =>
      animation({ animationType: 'complete', sourceInfo: { playerIndex: 0, source: 'build', index: 1 } }),
    );
    const view = getCenterPilesView({ deck: [], completedBuildPiles: cards(5) }, completions);

    expect(view.retreatCount).toBe(5);
    expect(view.retreatPreviewCards.map((c) => c.value)).toEqual([1, 2, 3]);
  });

  it('flags the shuffle only once its marker has started', () => {
    const marker = animation({ animationType: 'shuffle', sourceInfo: { playerIndex: -1, source: 'deck', index: -1 } });

    expect(getCenterPilesView({ deck: cards(4), completedBuildPiles: [] }, [marker]).isShuffling).toBe(false);
    expect(
      getCenterPilesView({ deck: cards(4), completedBuildPiles: [] }, [{ ...marker, hasStarted: true }]).isShuffling,
    ).toBe(true);
    // The marker is not a draw: it never keeps an empty Pioche looking dealt.
    expect(getCenterPilesView({ deck: [], completedBuildPiles: [] }, [marker]).showDeckBack).toBe(false);
  });
});
