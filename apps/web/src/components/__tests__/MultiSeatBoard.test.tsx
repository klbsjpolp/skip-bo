import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { canPlayCard, type GameState } from '@skipbo/game-core';

import { LocalGameBoard } from '@/components/LocalGameBoard';
import { getUiFixture } from '@/testing/uiFixtures';

vi.mock('@/contexts/useCardAnimation', () => ({
  useCardAnimation: () => ({
    activeAnimations: [],
    isCardBeingAnimated: () => false,
    removeAnimation: vi.fn(),
    startAnimation: vi.fn(),
    waitForAnimations: vi.fn(async () => undefined),
  }),
}));

const renderBoard = (gameState: GameState) =>
  render(
    <LocalGameBoard
      gameState={gameState}
      selectCard={vi.fn()}
      playCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
      discardCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
      clearSelection={vi.fn()}
      canPlayCard={canPlayCard}
    />,
  );

describe('LocalGameBoard on tables of 3 and 4', () => {
  test('keeps the heads-up board for one AI', () => {
    const { container } = renderBoard(getUiFixture('ready-human'));

    expect(screen.queryAllByTestId('seat-summary')).toHaveLength(0);
    expect(screen.getByTestId('opponent-player-area')).toBeTruthy();
    expect(container.querySelector('.multi-seat-board')).toBeNull();
  });

  test('renders a compact summary per AI seat, in turn order, and the full local area', () => {
    const { container } = renderBoard(getUiFixture('ai-turn-4p'));

    const seats = screen.getAllByTestId('seat-summary');
    expect(seats.map((seat) => seat.getAttribute('data-player-index'))).toEqual(['1', '2', '3']);
    expect(screen.getAllByTestId('seat-summary-name').map((name) => name.textContent)).toEqual([
      'IA 1',
      'IA 2',
      'IA 3',
    ]);
    expect(screen.getByTestId('local-player-area')).toBeTruthy();
    expect(container.querySelector('[data-testid="game-board"]')?.getAttribute('data-seat-count')).toBe('4');

    // Public piles stay visible: stock top card, four discard piles, hand backs.
    for (const seat of seats) {
      expect(seat.querySelector('.stock-pile .card')).toBeTruthy();
      expect(seat.querySelectorAll('.discard-piles .discard-pile-stack')).toHaveLength(4);
      expect(seat.querySelector('.hand-area')).toBeTruthy();
    }
    expect(seats[0].querySelectorAll('.hand-area .back')).toHaveLength(5);
    expect(screen.getAllByTestId('seat-summary-stock-count').map((count) => count.textContent)).toEqual([
      'Talon 5',
      'Talon 4',
      'Talon 7',
    ]);
  });

  test('marks whose turn it is and names that seat in the status line', () => {
    renderBoard(getUiFixture('ai-turn-4p'));

    const active = screen.getAllByTestId('seat-summary').filter((seat) => seat.dataset.playerState === 'active');
    expect(active.map((seat) => seat.getAttribute('data-player-index'))).toEqual(['2']);
    expect(active[0].getAttribute('aria-current')).toBe('true');
    expect(active[0].classList.contains('active-turn')).toBe(true);
    expect(screen.getByTestId('game-message').textContent).toBe('Tour de IA 2');
  });

  test('announces a winning AI seat by name', () => {
    renderBoard(getUiFixture('victory-ai-4p'));

    const winner = screen.getAllByTestId('seat-summary').find((seat) => seat.dataset.playerState === 'winner');
    expect(winner?.getAttribute('data-player-index')).toBe('3');
    expect(screen.getByTestId('game-message').textContent).toBe('La partie est gagnée par IA 3 !');
    expect(screen.queryByTestId('local-hand-fold-toggle')).toBeNull();
  });

  test('folds only the local hand while another seat plays', () => {
    const { container } = renderBoard(getUiFixture('ai-turn-4p'));
    const localArea = screen.getByTestId('local-player-area');
    expect(localArea.querySelector('.hand-area')).toBeTruthy();

    fireEvent.click(screen.getByTestId('local-hand-fold-toggle'));

    // Still mounted, so online draw flights can measure its slots, but hidden.
    const foldedHand = localArea.querySelector('.hand-section-folded');
    expect(foldedHand?.querySelector('.hand-area')).toBeTruthy();
    expect(foldedHand?.getAttribute('aria-hidden')).toBe('true');
    expect(localArea.classList.contains('hand-folded')).toBe(true);
    // Public piles stay: the local stock and discards, and every remote seat.
    expect(localArea.querySelectorAll('.discard-pile-stack')).toHaveLength(4);
    expect(localArea.querySelector('.stock-pile')).toBeTruthy();
    expect(container.querySelectorAll('.seat-summary .hand-area')).toHaveLength(3);
    expect(screen.getByTestId('local-hand-fold-toggle').getAttribute('aria-pressed')).toBe('true');
  });

  test('offers no fold on the local turn', () => {
    renderBoard(getUiFixture('ready-human-3p'));

    expect(screen.queryByTestId('local-hand-fold-toggle')).toBeNull();
    expect(screen.getAllByTestId('seat-summary')).toHaveLength(2);
  });
});
