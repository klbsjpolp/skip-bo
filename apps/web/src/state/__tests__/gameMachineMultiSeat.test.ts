import { describe, expect, it, vi } from 'vitest';
import { createActor, waitFor } from 'xstate';

import type { GameAction, GameState } from '@skipbo/game-core';

import { gameMachine } from '@/state/gameMachine';
import type { AnimationDriver } from '@/services/animationDriver';

const { computeBestMove } = vi.hoisted(() => ({ computeBestMove: vi.fn() }));

vi.mock('@/ai/computeBestMove', () => ({ computeBestMove }));

const makeDriver = (): AnimationDriver => ({
  startAnimation: vi.fn(() => 'id'),
  removeAnimation: vi.fn(),
  waitForAnimations: vi.fn(async () => undefined),
  animateMove: vi.fn(() => 0),
  animateDraws: vi.fn(async () => 0),
  calculateDrawsDuration: vi.fn(() => 0),
  animateCompletion: vi.fn(() => 0),
});

// Every AI turn: select the first card in hand, then discard it — so each AI
// seat ends its turn one card short and must draw at the start of its next.
const selectThenDiscard = async (G: GameState): Promise<GameAction> => {
  if (!G.selectedCard) {
    const index = G.players[G.currentPlayerIndex].hand.findIndex((card) => card !== null);
    return { type: 'SELECT_CARD', source: 'hand', index };
  }
  return { type: 'DISCARD_CARD', discardPile: 0 };
};

const handSize = (G: GameState, index: number) => G.players[index].hand.filter(Boolean).length;

const humanEndsTurn = (actor: ReturnType<typeof createActor<typeof gameMachine>>) => {
  const { G } = actor.getSnapshot().context;
  const index = G.players[0].hand.findIndex((card) => card !== null);
  actor.send({ type: 'SELECT_CARD', source: 'hand', index });
  actor.send({ type: 'DISCARD_CARD', discardPile: 0 });
};

describe('gameMachine with several AI seats', () => {
  it.each([3, 4])('chains the AI turns of a %i-seat table, each starting with its own draw', async (playerCount) => {
    const driver = makeDriver();
    computeBestMove.mockImplementation(selectThenDiscard);

    const actor = createActor(gameMachine, { input: { driver, playerCount } });
    actor.start();
    await waitFor(actor, (state) => state.matches('humanTurn.ready'));
    expect(actor.getSnapshot().context.G.players).toHaveLength(playerCount);

    for (let round = 0; round < 2; round++) {
      humanEndsTurn(actor);
      await waitFor(actor, (state) => state.matches('botTurn'));
      await waitFor(actor, (state) => state.matches('humanTurn.ready') && state.context.G.currentPlayerIndex === 0, {
        timeout: 5000,
      });
    }

    const { G } = actor.getSnapshot().context;
    // Round 2: every AI seat drew back to 5 at the start of its turn, then
    // discarded one. Without a draw per seat, the AI seats after the first
    // would be two cards short.
    for (let index = 1; index < playerCount; index++) {
      expect(handSize(G, index)).toBe(4);
      expect(G.players[index].discardPiles[0]).toHaveLength(2);
    }
    // Each AI seat drew through the driver, routed to its own seat.
    const drawnSeats = vi.mocked(driver.animateDraws).mock.calls.map(([playerIndex]) => playerIndex);
    for (let index = 1; index < playerCount; index++) {
      expect(drawnSeats).toContain(index);
    }
  });
});
