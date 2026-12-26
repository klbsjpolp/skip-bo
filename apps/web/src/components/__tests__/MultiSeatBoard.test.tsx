import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { canPlayCard, type GameState } from '@skipbo/game-core';

import { LocalGameBoard } from '@/components/LocalGameBoard';
import { OpponentSizeToggle } from '@/components/OpponentSizeToggle';
import { getOpponentSize, getOpponentSizeStorageKey, LEGACY_OPPONENT_SIZE_STORAGE_KEY } from '@/state/opponentSize';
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
    // The stock count sits on the pile, and the hand has no count.
    expect(seats.map((seat) => seat.querySelector('.count-label')?.textContent)).toEqual([
      'Talon (5)',
      'Talon (4)',
      'Talon (7)',
    ]);
    // Each non-empty discard pile says how many cards lie under its top card.
    expect(
      seats.map((seat) =>
        [...seat.querySelectorAll('.discard-pile-stack')].map(
          (pile) => pile.querySelector('.discard-pile-count')?.textContent ?? null,
        ),
      ),
    ).toEqual(
      getUiFixture('ai-turn-4p')
        .players.slice(1)
        .map((player) => player.discardPiles.map((pile) => (pile.length > 0 ? String(pile.length) : null))),
    );
    expect(screen.getByTestId('local-player-area').querySelector('.discard-pile-count')).toBeNull();
    for (const seat of seats) {
      expect(seat.textContent).not.toContain('Main');
    }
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
  });

  test('summarizes the remote seats on the local turn', () => {
    renderBoard(getUiFixture('ready-human-3p'));

    expect(screen.getAllByTestId('seat-summary')).toHaveLength(2);
  });
});

describe('OpponentSizeToggle', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test('switches the board at once and remembers the choice', () => {
    renderBoard(getUiFixture('ai-turn-4p'));
    render(<OpponentSizeToggle playerCount={4} />);
    const board = screen.getByTestId('game-board');
    const toggle = screen.getByTestId('opponent-size-toggle');
    expect(board.dataset.opponentSize).toBe('small');

    fireEvent.click(toggle);
    expect(board.dataset.opponentSize).toBe('large');
    // Full areas like the local one: named, and no counts over the piles.
    const areas = screen.getAllByTestId('opponent-player-area');
    expect(areas.map((area) => area.getAttribute('aria-label'))).toEqual([
      'Zone de IA 1',
      'Zone de IA 2',
      'Zone de IA 3',
    ]);
    expect(screen.getByRole('region', { name: 'Zone de IA 2' }).getAttribute('aria-current')).toBe('true');
    expect(areas.filter((area) => area.hasAttribute('aria-current'))).toHaveLength(1);
    expect(areas.map((area) => area.querySelector('h2')?.textContent)).toEqual(['IA 1', 'IA 2', 'IA 3']);
    expect(screen.queryAllByTestId('seat-summary')).toHaveLength(0);
    expect(board.querySelectorAll('.discard-pile-count')).toHaveLength(0);
    expect(toggle.textContent).toBe('Réduire les adversaires');
    expect(localStorage.getItem(getOpponentSizeStorageKey(4))).toBe('large');

    fireEvent.click(toggle);
    expect(board.dataset.opponentSize).toBe('small');
    expect(localStorage.getItem(getOpponentSizeStorageKey(4))).toBe('small');
  });

  test('keeps one choice per number of players, over the one of the first release', () => {
    localStorage.setItem(LEGACY_OPPONENT_SIZE_STORAGE_KEY, 'large');
    render(<OpponentSizeToggle playerCount={4} />);

    fireEvent.click(screen.getByTestId('opponent-size-toggle'));
    expect(getOpponentSize(4)).toBe('small');
    expect(getOpponentSize(3)).toBe('large');
  });

  test('follows the screen until a choice is made', () => {
    let fits = true;
    const changeListeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return fits;
      },
      addEventListener: (_: string, listener: () => void) => changeListeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => changeListeners.delete(listener),
    }));
    const turnScreen = (nextFits: boolean) =>
      act(() => {
        fits = nextFits;
        changeListeners.forEach((listener) => listener());
      });
    renderBoard(getUiFixture('ai-turn-4p'));
    render(<OpponentSizeToggle playerCount={4} />);
    const board = screen.getByTestId('game-board');
    expect(board.dataset.opponentSize).toBe('large');

    turnScreen(false);
    expect(board.dataset.opponentSize).toBe('small');

    fireEvent.click(screen.getByTestId('opponent-size-toggle'));
    fireEvent.click(screen.getByTestId('opponent-size-toggle'));
    turnScreen(true);
    expect(board.dataset.opponentSize).toBe('small');
  });

  // Last: with storage blocked the choice stays in memory for the visit.
  test('still switches when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('storage blocked');
    };
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    try {
      render(<OpponentSizeToggle playerCount={4} />);
      const toggle = screen.getByTestId('opponent-size-toggle');
      expect(toggle.textContent).toBe('Agrandir les adversaires');

      fireEvent.click(toggle);
      expect(toggle.textContent).toBe('Réduire les adversaires');
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });
});
