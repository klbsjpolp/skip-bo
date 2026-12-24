import { describe, expect, it, vi } from 'vitest';
import { createActor, waitFor } from 'xstate';
import type { GameAction, GameState } from '@skipbo/game-core';

import { noopAnimationDriver } from '@/services/animationDriver';
import { gameMachine } from '@/state/gameMachine';

const { computeBestMove } = vi.hoisted(() => ({ computeBestMove: vi.fn() }));

vi.mock('@/ai/computeBestMove', () => ({ computeBestMove }));

computeBestMove.mockImplementation(async (G: GameState): Promise<GameAction> =>
  G.selectedCard
    ? { type: 'DISCARD_CARD', discardPile: 0 }
    : { type: 'SELECT_CARD', source: 'hand', index: G.players[G.currentPlayerIndex].hand.findIndex(Boolean) },
);

const start = (playerCount: number, humanCount: number) => {
  const animateDraws = vi.fn(async () => 0);
  const actor = createActor(gameMachine, {
    input: { playerCount, humanCount, driver: { ...noopAnimationDriver, animateDraws } },
  });
  actor.start();
  const context = () => actor.getSnapshot().context;
  const handoffTo = (seat: number) =>
    waitFor(actor, (state) => state.matches('humanTurn.handoff') && state.context.G.currentPlayerIndex === seat, {
      timeout: 5000,
    });
  const playTurn = async () => {
    actor.send({ type: 'REVEAL_HAND' });
    await waitFor(actor, (state) => state.matches('humanTurn.ready'));
    const { G } = context();
    actor.send({ type: 'SELECT_CARD', source: 'hand', index: G.players[G.currentPlayerIndex].hand.findIndex(Boolean) });
    actor.send({ type: 'DISCARD_CARD', discardPile: 0 });
  };
  return { actor, animateDraws, context, handoffTo, playTurn };
};

const handSize = (G: GameState, seat: number) => G.players[seat].hand.filter(Boolean).length;

describe('gameMachine with several humans', () => {
  it('waits for each human to turn their hand up, and only then draws', async () => {
    const { actor, animateDraws, context, handoffTo, playTurn } = start(2, 2);
    await handoffTo(0);
    expect(context()).toMatchObject({ viewerSeatIndex: 0, isAwaitingReveal: true });

    // Nothing can be picked up from a hand still face down.
    actor.send({ type: 'SELECT_CARD', source: 'stock', index: 0 });
    expect(context().G.selectedCard).toBeNull();

    await playTurn();
    // The turn has passed, but the next player does not have the device yet.
    actor.send({ type: 'SELECT_CARD', source: 'stock', index: 0 });
    expect(context().G.selectedCard).toBeNull();
    expect(context().viewerSeatIndex).toBe(0);

    await handoffTo(1);
    expect(context()).toMatchObject({ viewerSeatIndex: 1, isAwaitingReveal: true });
    await playTurn();
    await handoffTo(0);

    // Back to the first player, one card short: the draw waits for the reveal.
    expect(handSize(context().G, 0)).toBe(4);
    expect(animateDraws).not.toHaveBeenCalled();
    actor.send({ type: 'REVEAL_HAND' });
    await waitFor(actor, (state) => state.matches('humanTurn.ready'));
    expect(context().isAwaitingReveal).toBe(false);
    expect(handSize(context().G, 0)).toBe(5);
  });

  it('keeps the board on the last human while the AIs play', async () => {
    const { context, handoffTo, playTurn, actor } = start(3, 2);
    await handoffTo(0);
    await playTurn();
    await handoffTo(1);
    await playTurn();
    await waitFor(actor, (state) => state.matches('botTurn'));
    expect(context().viewerSeatIndex).toBe(1);
    await handoffTo(0);
    expect(context().G.players[2].discardPiles[0]).toHaveLength(1);
  });

  it('routes END_TURN to the next human and ignores the AI debug action without an AI', async () => {
    const { actor, handoffTo, context } = start(2, 2);
    await handoffTo(0);
    actor.send({ type: 'REVEAL_HAND' });
    await waitFor(actor, (state) => state.matches('humanTurn.ready'));
    actor.send({ type: 'DEBUG_CLEAR_AI_STOCK_PILE' });
    expect(actor.getSnapshot().matches('humanTurn.ready')).toBe(true);
    actor.send({ type: 'END_TURN' });
    expect(context()).toMatchObject({ viewerSeatIndex: 1, isAwaitingReveal: true });
  });

  it('never hides a lone human’s hand', async () => {
    const { actor, context } = start(2, 1);
    await waitFor(actor, (state) => state.matches('humanTurn.ready'));
    expect(context().isAwaitingReveal).toBe(false);
  });
});
