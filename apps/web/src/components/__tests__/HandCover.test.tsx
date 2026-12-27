import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { canPlayCard, initialGameState } from '@skipbo/game-core';

import { LocalGameBoard } from '@/components/LocalGameBoard';
import { HandSection } from '@/components/player-area/HandSection';
import { CardAnimationProvider } from '@/contexts/CardAnimationContext';
import { DragProvider } from '@/contexts/DragContext';
import { nameLocalSeats, rotateToSeat, type HandCover } from '@/game/passAndPlay';

const move = async () => ({ success: true, message: '' });

const renderBoard = (handCover?: HandCover, playerCount = 2) => {
  const selectCard = vi.fn();
  render(
    <CardAnimationProvider>
      <DragProvider>
        <LocalGameBoard
          gameState={nameLocalSeats(initialGameState({ playerCount, humanCount: 2 }))}
          selectCard={selectCard}
          playCard={move}
          discardCard={move}
          clearSelection={vi.fn()}
          canPlayCard={canPlayCard}
          handCover={handCover}
        />
      </DragProvider>
    </CardAnimationProvider>,
  );
  const area = screen.getByTestId('local-player-area');
  return {
    selectCard,
    area,
    faceUp: area.querySelectorAll('.hand-area .card-number'),
    draggable: area.querySelectorAll('[data-drag-source]'),
  };
};

describe('handoff', () => {
  it('never shows the next hand, even if the board turns before the last one is face down', () => {
    const game = nameLocalSeats(initialGameState({ playerCount: 2, humanCount: 2 }));
    const hand = (seat: number, handCover?: HandCover) => (
      <CardAnimationProvider>
        <DragProvider>
          <HandSection
            player={game.players[seat]}
            playerIndex={0}
            isCurrentPlayer={false}
            gameState={game}
            selectCard={vi.fn()}
            playCard={move}
            discardCard={move}
            clearSelection={vi.fn()}
            handCover={handCover}
          />
        </DragProvider>
      </CardAnimationProvider>
    );
    const faceUp = () => document.querySelectorAll('.hand-area .card-number').length;
    const { rerender } = render(hand(0));
    rerender(hand(0, { playerName: 'Joueur 1', onReveal: null }));
    expect(faceUp()).toBe(5);
    rerender(hand(1, { playerName: 'Joueur 2', onReveal: null }));
    expect(faceUp()).toBe(0);
  });

  it.each([2, 3])('covers the hand, turns a %i-seat board, then offers the reveal', async (playerCount) => {
    const game = nameLocalSeats(initialGameState({ playerCount, humanCount: playerCount }));
    const board = (viewer: number, handCover?: HandCover) => (
      <CardAnimationProvider>
        <DragProvider>
          <LocalGameBoard
            gameState={rotateToSeat({ ...game, currentPlayerIndex: viewer }, viewer)}
            selectCard={vi.fn()}
            playCard={move}
            discardCard={move}
            clearSelection={vi.fn()}
            canPlayCard={canPlayCard}
            handCover={handCover}
          />
        </DragProvider>
      </CardAnimationProvider>
    );
    const faceUp = () => screen.getByTestId('local-player-area').querySelectorAll('.hand-area .card-number').length;
    const { rerender } = render(board(0));
    expect(faceUp()).toBe(5);
    expect(document.querySelectorAll('[data-drag-source]').length).toBeGreaterThan(0);

    rerender(board(0, { playerName: 'Joueur 1', onReveal: null }));
    // Still showing the faces it is turning away, but no longer in play.
    expect(faceUp()).toBe(5);
    expect(document.querySelectorAll('[data-drag-source]')).toHaveLength(0);
    await act(async () => {});
    expect(faceUp()).toBe(0);

    rerender(board(1, { playerName: 'Joueur 2', onReveal: vi.fn() }));
    expect(faceUp()).toBe(0);
    expect(screen.queryByTestId('reveal-hand')).toBeNull();
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Joueur 2 : révéler ma main' })).toBeTruthy();
  });
});

describe('hand cover', () => {
  it.each([2, 3])('hides the hand of a %i-seat table until its player reveals it', (playerCount) => {
    const onReveal = vi.fn();
    const { area, faceUp, draggable, selectCard } = renderBoard({ playerName: 'Joueur 1', onReveal }, playerCount);

    expect(faceUp).toHaveLength(0);
    expect(draggable).toHaveLength(0);
    fireEvent.click(area.querySelector('[data-card-index="0"] .card')!);
    expect(selectCard).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Joueur 1 : révéler ma main' }));
    expect(onReveal).toHaveBeenCalledOnce();
  });

  it('offers no reveal while it is another seat’s turn', () => {
    const { faceUp } = renderBoard({ playerName: 'Joueur 1', onReveal: null });
    expect(faceUp).toHaveLength(0);
    expect(screen.queryByTestId('reveal-hand')).toBeNull();
  });

  it('shows the hand once uncovered', () => {
    const { faceUp, draggable } = renderBoard();
    expect(faceUp).toHaveLength(5);
    expect(draggable.length).toBeGreaterThan(0);
  });
});
