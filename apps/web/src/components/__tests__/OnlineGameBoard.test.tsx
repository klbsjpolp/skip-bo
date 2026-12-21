import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { initialGameState, type Card, type GameState } from '@skipbo/game-core';

import { OnlineGameBoard } from '@/components/OnlineGameBoard';

vi.mock('@/contexts/useCardAnimation', () => ({
  useCardAnimation: () => ({
    activeAnimations: [],
    isCardBeingAnimated: () => false,
    removeAnimation: vi.fn(),
    startAnimation: vi.fn(),
    waitForAnimations: vi.fn(async () => undefined),
  }),
}));

const card = (value: number, isSkipBo = false): Card => ({ value, isSkipBo });

const createOnlineState = (): GameState => {
  const state = initialGameState({ playerCount: 4 });
  const remoteHand = [card(1), card(2), card(3), card(4), card(5)];

  state.players = state.players.map((player, playerIndex) => ({
    ...player,
    discardPiles: player.discardPiles.map(() => []),
    hand: playerIndex === 0 ? player.hand : remoteHand.map((handCard) => ({ ...handCard })),
    isAI: playerIndex !== 0,
    name: `Joueur ${playerIndex + 1}`,
    seatIndex: playerIndex,
    stockPile: [],
  }));

  state.players[1].stockPile = [card(3)];
  state.players[1].discardPiles[0] = [card(8)];
  state.players[2].stockPile = [card(4)];
  state.players[2].discardPiles[1] = [card(9)];
  state.players[3].stockPile = [card(5)];
  state.players[3].discardPiles[2] = [card(10)];
  state.message = { code: 'WAITING_FOR_START' };

  return state;
};

const createTwoPlayerOnlineState = (): GameState => {
  const state = initialGameState({ playerCount: 2 });

  state.players = state.players.map((player, playerIndex) => ({
    ...player,
    isAI: playerIndex !== 0,
    seatIndex: playerIndex,
  }));
  state.message = { code: 'YOUR_TURN' };

  return state;
};

describe('OnlineGameBoard', () => {
  test('renders a heads-up player area for the opponent in two-player online games', () => {
    const { container } = render(
      <OnlineGameBoard
        gameState={createTwoPlayerOnlineState()}
        selectCard={vi.fn()}
        playCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        discardCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        clearSelection={vi.fn()}
        canPlayCard={() => false}
      />,
    );

    expect(container.querySelectorAll('.player-area')).toHaveLength(2);
    expect(screen.getByTestId('opponent-player-area')).toBeTruthy();
    expect(screen.getByTestId('local-player-area')).toBeTruthy();
    expect(container.querySelectorAll('[data-testid="opponent-player-area"] .hand-area .back')).toHaveLength(5);
  });

  test('renders remote seats with player-area styling and without opponent labels', () => {
    const { container } = render(
      <OnlineGameBoard
        gameState={createOnlineState()}
        selectCard={vi.fn()}
        playCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        discardCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        clearSelection={vi.fn()}
        canPlayCard={() => false}
      />,
    );

    expect(container.querySelectorAll('.player-area')).toHaveLength(4);
    expect(screen.queryByText(/Adversaire/)).toBeNull();
    expect(screen.queryByText('Tour')).toBeNull();
    expect(screen.getByText('Joueur 2')).toBeTruthy();
    expect(screen.getByText('Joueur 3')).toBeTruthy();
    expect(screen.getByText('Joueur 4')).toBeTruthy();
    expect(container.querySelectorAll('.player-area[data-player-index="1"] .hand-area .back')).toHaveLength(5);
    expect(container.querySelectorAll('.player-area[data-player-index="2"] .hand-area .back')).toHaveLength(5);
    expect(container.querySelectorAll('.player-area[data-player-index="3"] .hand-area .back')).toHaveLength(5);
  });

  test("shows a disconnected seat's countdown beside its name, by seat index", () => {
    const state = createOnlineState();
    // The view is viewer-relative: board player 2 sits in seat 3.
    state.players = state.players.map((player, index) => ({ ...player, seatIndex: (index + 1) % 4 }));
    const { container } = render(
      <OnlineGameBoard
        gameState={state}
        selectCard={vi.fn()}
        playCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        discardCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        clearSelection={vi.fn()}
        canPlayCard={() => false}
        disconnectedSeats={[{ seatIndex: 3, disconnectedAt: new Date().toISOString() }]}
      />,
    );

    const badges = screen.getAllByTestId('seat-disconnect-badge');
    expect(badges).toHaveLength(1);
    const header = container.querySelector('.player-area[data-player-index="2"] [data-testid="seat-summary-name"]');
    expect(header?.contains(badges[0])).toBe(true);
    expect(badges[0].getAttribute('aria-label')).toBe('Déconnecté, quitte la partie dans 5:00');
  });

  test('shows the badge in the heads-up name too', () => {
    const state = createTwoPlayerOnlineState();
    state.players[1].name = 'Bob';
    const { container } = render(
      <OnlineGameBoard
        gameState={state}
        selectCard={vi.fn()}
        playCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        discardCard={vi.fn(async () => ({ success: true, message: 'ok' }))}
        clearSelection={vi.fn()}
        canPlayCard={() => false}
        disconnectedSeats={[{ seatIndex: 1, disconnectedAt: new Date().toISOString() }]}
      />,
    );

    const name = container.querySelector('[data-testid="opponent-player-area"] h2');
    expect(name?.textContent).toContain('Bob');
    expect(name?.querySelector('[data-testid="seat-disconnect-badge"]')).toBeTruthy();
  });
});
