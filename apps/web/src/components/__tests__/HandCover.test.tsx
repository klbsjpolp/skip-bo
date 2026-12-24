import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { canPlayCard, initialGameState } from '@skipbo/game-core';

import { LocalGameBoard } from '@/components/LocalGameBoard';
import { CardAnimationProvider } from '@/contexts/CardAnimationContext';
import { DragProvider } from '@/contexts/DragContext';
import { nameLocalSeats, type HandCover } from '@/game/passAndPlay';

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
