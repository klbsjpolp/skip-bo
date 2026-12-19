import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PlayerArea } from '@/components/PlayerArea';
import { DragProvider } from '@/contexts/DragContext';
import { CardAnimationProvider } from '@/contexts/CardAnimationContext';
import type { Card, GameConfig, GameState, MoveResult, Player } from '@skipbo/game-core';

/**
 * A player area announces three different things, and before this suite nothing
 * asserted any of them. The view used to mark every remote seat `isAI: true` so
 * that the board could find it, which gave a human opponent the AI's label and
 * the AI's test id. Seat role is position; `isAI` is only ever about a real AI.
 */

const FIXTURE_CONFIG: GameConfig = {
  DECK_SIZE: 162,
  SKIP_BO_CARDS: 18,
  CARD_COPIES_PER_RANK: 12,
  HAND_SIZE: 5,
  STOCK_SIZE: 30,
  BUILD_PILES_COUNT: 4,
  DISCARD_PILES_COUNT: 4,
  CARD_VALUES_MIN: 1,
  CARD_VALUES_MAX: 12,
  CARD_VALUES_SKIP_BO: 0,
};

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

const createHandlers = () => ({
  selectCard: vi.fn() as unknown as (
    source: 'hand' | 'stock' | 'discard',
    index: number,
    discardPileIndex?: number,
  ) => void,
  playCard: vi.fn(async () => ({ success: true, message: 'ok' })) as unknown as (
    buildPileIndex: number,
  ) => Promise<MoveResult>,
  discardCard: vi.fn(async () => ({ success: true, message: 'ok' })) as unknown as (
    discardPileIndex: number,
  ) => Promise<MoveResult>,
  clearSelection: vi.fn() as unknown as () => void,
});

const createPlayer = (overrides: Partial<Player> = {}): Player => ({
  isAI: false,
  stockPile: [card(11), card(12)],
  hand: [card(3), card(4), card(5), card(6), card(7)],
  discardPiles: [[], [], [], []],
  ...overrides,
});

const createGameState = (opponent: Player, currentPlayerIndex = 0): GameState => ({
  deck: [],
  buildPiles: [[], [], [], []],
  completedBuildPiles: [],
  players: [createPlayer(), opponent],
  currentPlayerIndex,
  gameIsOver: false,
  winnerIndex: null,
  selectedCard: null,
  message: { code: 'SELECT_CARD' },
  config: FIXTURE_CONFIG,
});

/**
 * The stock pile renders a placeholder card behind its top card, so the first
 * `.card` in the DOM is not the one that takes the press. Real cards carry
 * `data-value`.
 */
const stockTopOf = (testId: string): Element => {
  const cards = screen.getByTestId(testId).querySelectorAll('.stock-pile .card[data-value]');
  expect(cards.length).toBeGreaterThan(0);
  return cards[cards.length - 1];
};

const renderSeat = (gameState: GameState, playerIndex: number, handlers = createHandlers(), isWinner = false) => {
  render(
    <CardAnimationProvider>
      <DragProvider>
        <PlayerArea
          player={gameState.players[playerIndex]}
          playerIndex={playerIndex}
          isCurrentPlayer={playerIndex === gameState.currentPlayerIndex}
          isWinner={isWinner}
          gameState={gameState}
          selectCard={handlers.selectCard}
          playCard={handlers.playCard}
          discardCard={handlers.discardCard}
          clearSelection={handlers.clearSelection}
        />
      </DragProvider>
    </CardAnimationProvider>,
  );
  return handlers;
};

describe('PlayerArea seat role', () => {
  it('announces the local seat as the viewer own area', () => {
    renderSeat(createGameState(createPlayer({ isAI: true })), 0);

    const area = screen.getByTestId('local-player-area');
    expect(area.getAttribute('aria-label')).toBe('Votre zone');
    expect(area.getAttribute('data-seat-role')).toBe('local');
  });

  it('announces an AI seat as the AI player', () => {
    renderSeat(createGameState(createPlayer({ isAI: true })), 1);

    const area = screen.getByTestId('opponent-player-area');
    expect(area.getAttribute('aria-label')).toBe('Zone du joueur IA');
    expect(area.getAttribute('data-seat-role')).toBe('opponent');
  });

  it('announces a human opponent as an opponent, not as the AI player', () => {
    // The defect this PR fixes: online every remote seat is a human, and used
    // to arrive here marked isAI.
    renderSeat(createGameState(createPlayer({ isAI: false })), 1);

    const area = screen.getByTestId('opponent-player-area');
    expect(area.getAttribute('aria-label')).toBe("Zone de l'adversaire");
    expect(area.getAttribute('data-seat-role')).toBe('opponent');
  });

  it('marks the winning seat as the winner', () => {
    renderSeat(createGameState(createPlayer({ isAI: true })), 0, createHandlers(), true);

    const area = screen.getByTestId('local-player-area');
    expect(area.classList.contains('winner')).toBe(true);
    expect(area.getAttribute('data-player-state')).toBe('winner');
  });

  it('selects the local stock top when the local seat presses it on its turn', () => {
    // The positive control for the test below: without it, "not called" would
    // pass even if the press never reached the pile at all.
    const handlers = renderSeat(createGameState(createPlayer({ isAI: false })), 0);

    fireEvent.click(stockTopOf('local-player-area'));

    expect(handlers.selectCard).toHaveBeenCalledWith('stock', 1, undefined);
  });

  it('ignores a press on a human opponent pile, even on that seat own turn', () => {
    // Interactivity follows the same rule as the label. A remote human is not
    // an AI seat, so nothing here may key off isAI to refuse the press.
    const handlers = renderSeat(createGameState(createPlayer({ isAI: false }), 1), 1);

    fireEvent.click(stockTopOf('opponent-player-area'));

    expect(handlers.selectCard).not.toHaveBeenCalled();
    expect(handlers.clearSelection).not.toHaveBeenCalled();
  });
});
