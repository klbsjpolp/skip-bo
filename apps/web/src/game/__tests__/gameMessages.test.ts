import { describe, expect, it } from 'vitest';

import { initialGameState, type GameMessage, type GameState } from '@skipbo/game-core';

import { renderBoardMessage, renderGameMessage } from '@/game/gameMessages';

const cases: Array<[GameMessage, string]> = [
  [{ code: 'GAME_START' }, 'Nouvelle partie commencée !'],
  [{ code: 'INVALID_MOVE' }, 'Mouvement invalide'],
  [{ code: 'INVALID_MOVE_NO_SELECTION' }, 'Mouvement invalide: Aucune carte sélectionnée'],
  [{ code: 'INVALID_MOVE_CANNOT_PLAY' }, 'Mouvement invalide: Vous ne pouvez pas jouer cette carte'],
  [{ code: 'INVALID_MOVE_MUST_DISCARD_FROM_HAND' }, 'Mouvement invalide: Vous devez défausser une carte de votre main'],
  [{ code: 'INVALID_CARD_VALUE' }, 'Error: Invalid card value'],
  [{ code: 'SELECT_CARD' }, 'Sélectionnez une carte'],
  [{ code: 'SELECT_DESTINATION' }, 'Sélectionnez une destination'],
  [{ code: 'AI_PLAYING' }, "L'IA joue"],
  [{ code: 'CARD_PLAYED' }, 'Vous avez joué une carte'],
  [{ code: 'TURN_ENDED', previousPlayerIsAI: true, nextPlayerIsAI: false }, "Tour de l'IA terminé. C'est votre tour"],
  [{ code: 'TURN_ENDED', previousPlayerIsAI: false, nextPlayerIsAI: true }, "Votre tour est terminé. L'IA joue"],
  [{ code: 'GAME_WON', winnerIsAI: true }, "La partie est gagnée par l'IA !"],
  [{ code: 'GAME_WON', winnerIsAI: false }, 'La partie est gagnée par le joueur !'],
  [{ code: 'DEBUG_AI_HAND_SET' }, 'Main IA forcée (debug)'],
  [{ code: 'DEBUG_BUILD_PILE_READY' }, 'Pile de construction prête (debug)'],
  [{ code: 'DEBUG_HAND_SKIPBO_FILLED' }, 'Main remplie de Skip-Bo (debug)'],
  [{ code: 'DEBUG_STOCK_PILE_CLEARED' }, 'Pile de réserve vidée (debug)'],
  [{ code: 'DEBUG_AI_STOCK_PILE_CLEARED' }, 'Pile de réserve IA vidée (debug)'],
  [{ code: 'WAITING_FOR_PLAYERS' }, 'En attente d’au moins un autre joueur'],
  [{ code: 'WAITING_FOR_START' }, 'En attente du démarrage'],
  [{ code: 'YOU_WON' }, 'Vous avez gagné !'],
  [{ code: 'OPPONENT_WON', winnerName: 'Camille' }, 'Camille a gagné.'],
  [{ code: 'OPPONENT_WON' }, 'Un adversaire a gagné.'],
  [{ code: 'YOUR_TURN' }, "C'est votre tour"],
  [{ code: 'OPPONENT_TURN', playerName: 'Camille', stockPileLength: 12 }, 'Tour de Camille (12)'],
  [{ code: 'OPPONENT_TURN', playerName: 'Camille' }, 'Tour de Camille (0)'],
  [{ code: 'OPPONENT_TURN' }, 'Tour d’un adversaire'],
  [{ code: 'CONNECTING', roomCode: 'ABCD' }, 'Connexion à la partie ABCD'],
  [{ code: 'CONNECTING' }, 'Connexion à la partie'],
];

describe('renderGameMessage', () => {
  it.each(cases)('renders %j', (message, expected) => {
    expect(renderGameMessage(message)).toBe(expected);
  });
});

describe('renderBoardMessage', () => {
  const stateWith = (playerCount: number, overrides: Partial<GameState>): GameState => ({
    ...initialGameState({ playerCount }),
    ...overrides,
  });

  it('is exactly renderGameMessage on a heads-up table', () => {
    for (const [message, expected] of cases) {
      expect(renderBoardMessage(stateWith(2, { message, currentPlayerIndex: 1, winnerIndex: 1 }))).toBe(expected);
    }
  });

  it('names the AI seat whose turn it is', () => {
    expect(renderBoardMessage(stateWith(4, { message: { code: 'AI_PLAYING' }, currentPlayerIndex: 2 }))).toBe(
      'Tour de IA 2',
    );
  });

  it('names both seats when a turn passes from one AI to the next', () => {
    const message: GameMessage = { code: 'TURN_ENDED', previousPlayerIsAI: true, nextPlayerIsAI: true };
    expect(renderBoardMessage(stateWith(4, { message, currentPlayerIndex: 3 }))).toBe(
      'Tour de IA 2 terminé. Tour de IA 3',
    );
  });

  it('names the next AI after the human ends a turn, and the last AI before the human', () => {
    expect(
      renderBoardMessage(
        stateWith(3, {
          message: { code: 'TURN_ENDED', previousPlayerIsAI: false, nextPlayerIsAI: true },
          currentPlayerIndex: 1,
        }),
      ),
    ).toBe('Votre tour est terminé. Tour de IA 1');
    expect(
      renderBoardMessage(
        stateWith(3, {
          message: { code: 'TURN_ENDED', previousPlayerIsAI: true, nextPlayerIsAI: false },
          currentPlayerIndex: 0,
        }),
      ),
    ).toBe("Tour de IA 2 terminé. C'est votre tour");
  });

  it('names the winning AI seat', () => {
    expect(renderBoardMessage(stateWith(4, { message: { code: 'GAME_WON', winnerIsAI: true }, winnerIndex: 3 }))).toBe(
      'La partie est gagnée par IA 3 !',
    );
  });

  it('keeps the human win and every other code as they are', () => {
    expect(renderBoardMessage(stateWith(3, { message: { code: 'GAME_WON', winnerIsAI: false }, winnerIndex: 0 }))).toBe(
      'La partie est gagnée par le joueur !',
    );
    expect(renderBoardMessage(stateWith(3, { message: { code: 'SELECT_CARD' } }))).toBe('Sélectionnez une carte');
  });

  it('uses the names an online view carries', () => {
    const state = stateWith(3, { message: { code: 'AI_PLAYING' }, currentPlayerIndex: 1 });
    state.players = state.players.map((player, index) => ({ ...player, name: `Joueur ${index + 1}` }));
    expect(renderBoardMessage(state)).toBe('Tour de Joueur 2');
  });
});
