import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { CardAnimationProvider } from '@/contexts/CardAnimationContext';
import { useMoveHint } from '@/hooks/useMoveHint';
import { useSkipBoGame } from '@/hooks/useSkipBoGame';
import { DEFAULT_LOCAL_GAME_SETTINGS, saveLocalGameSettings } from '@/state/localGameSettings';

const wrapper = ({ children }: { children: ReactNode }) => <CardAnimationProvider>{children}</CardAnimationProvider>;

const useGame = () => {
  const game = useSkipBoGame();
  const hint = useMoveHint({ ...game, isHandHidden: game.handCover !== undefined });
  return { ...game, hint };
};

describe('useSkipBoGame with two humans', () => {
  afterEach(() => localStorage.clear());

  it('turns the board to each player, whose hand is covered until they reveal it', async () => {
    saveLocalGameSettings({ ...DEFAULT_LOCAL_GAME_SETTINGS, opponentCount: 0, humanOpponentCount: 1 });
    const { result } = renderHook(useGame, { wrapper });

    expect(result.current.handCover?.playerName).toBe('Joueur 1');
    expect(result.current.hint.canRequestHint).toBe(false);

    act(() => result.current.handCover?.onReveal?.());
    expect(result.current.handCover).toBeUndefined();
    expect(result.current.hint.canRequestHint).toBe(true);
    await waitFor(() => {
      act(() => result.current.selectCard('hand', 0));
      expect(result.current.gameState.selectedCard).not.toBeNull();
    });

    await act(async () => {
      await result.current.discardCard(0);
    });
    await waitFor(() => expect(result.current.handCover?.playerName).toBe('Joueur 2'));
    expect(result.current.handCover?.onReveal).not.toBeNull();
    expect(result.current.gameState.currentPlayerIndex).toBe(0);
    expect(result.current.gameState.players.map((player) => player.name)).toEqual(['Joueur 2', 'Joueur 1']);
    expect(result.current.seatOrderedGameState.players[0].discardPiles[0]).toHaveLength(1);

    // A finished game has nothing left to hide.
    act(() => result.current.debugWin());
    expect(result.current.handCover).toBeUndefined();
    expect(result.current.seatOrderedGameState.winnerIndex).toBe(1);
  });
});
