import {
  type Card,
  type GameAction,
  type GameMessage,
  gameReducer,
  getCompletedBuildPileCards,
  type GameState,
  type HandRefillReshuffle,
  initialGameState,
} from '@skipbo/game-core';
import { getDefaultPlayerName } from '@klbsjpolp/realtime-core';
import { type ClientGameView, serializeClientGameView } from '@skipbo/skipbo-runtime';

import type { AnimationDriver } from '@/services/animationDriver';

export interface DrawTransition {
  cards: Card[];
  handIndices: number[];
  playerIndex: number;
  /** The Remélange this refill went through, when it did (see attachReshuffle). */
  reshuffle?: HandRefillReshuffle;
}

export interface OpponentTransition {
  action: Extract<GameAction, { type: 'DISCARD_CARD' | 'PLAY_CARD' }>;
  animationCard: Card;
  completedBuildPileIndex?: number;
  completedCards?: Card[];
  sourceRevealed: boolean;
  targetPileLength: number;
}

export interface TurnPresentationOverride {
  currentPlayerIndex: number;
  message: GameMessage;
}

export const cloneGameStateFromView = (view: ClientGameView): GameState => ({
  buildPiles: view.buildPiles.map((pile) => pile.map((card) => ({ ...card }))),
  completedBuildPiles: view.completedBuildPiles.map((card) => ({ ...card })),
  config: view.config,
  currentPlayerIndex: view.currentPlayerIndex,
  deck: view.deck.map((card) => ({ ...card })),
  gameIsOver: view.gameIsOver,
  message: view.message,
  players: view.players.map((player) => ({
    ...player,
    discardPiles: player.discardPiles.map((pile) => pile.map((card) => ({ ...card }))),
    hand: player.hand.map((card) => (card ? { ...card } : null)),
    stockPile: player.stockPile.map((card) => ({ ...card })),
  })),
  selectedCard: view.selectedCard ? { ...view.selectedCard, card: { ...view.selectedCard.card } } : null,
  winnerIndex: view.winnerIndex,
});

export const createPlaceholderGameState = (roomCode: string, seatCapacity: number): GameState => {
  const state = initialGameState({ playerCount: seatCapacity });

  state.deck = [];
  state.buildPiles = state.buildPiles.map(() => []);
  state.completedBuildPiles = [];
  state.players = state.players.map((player, playerIndex) => ({
    ...player,
    discardPiles: player.discardPiles.map(() => []),
    hand: player.hand.map(() => null),
    // Online rooms have no AI seats, placeholder included: seat role is
    // position, and the lobby board reads it that way.
    isAI: false,
    // `name` is the only display-name channel, so the placeholder has to carry
    // the default itself: the lobby reads these seats before the host's first
    // view arrives, and nothing downstream defaults a missing name any more.
    name: getDefaultPlayerName(playerIndex),
    seatIndex: playerIndex,
    stockPile: [],
  }));
  state.message = { code: 'CONNECTING', roomCode };

  return state;
};

const serializeLocalView = (gameState: GameState, currentView: ClientGameView): ClientGameView =>
  serializeClientGameView({
    gameState,
    room: {
      ...currentView.room,
      // The one field an optimistic move may change: the host nulls the current
      // seat once the game is over (hostRuntime's viewForSeat), and a play that
      // empties the stock pile ends the game here too. Everything else about
      // the room is the server's to say, so it carries over untouched.
      currentSeatIndex: gameState.gameIsOver ? null : currentView.room.currentSeatIndex,
    },
    viewerSeatIndex: 0,
  });

export const applyOptimisticPlayView = (
  currentView: ClientGameView,
  buildPile: number,
  shouldHideRefilledHand: boolean,
): ClientGameView => {
  const currentState = cloneGameStateFromView(currentView);

  if (!shouldHideRefilledHand) {
    return serializeLocalView(gameReducer(currentState, { type: 'PLAY_CARD', buildPile }), currentView);
  }

  // The play empties the hand, so the reducer refills it — and, if the Pioche
  // ran dry, pours the Retrait into it. Neither is ours to guess: the host
  // deals the refill. Show the play alone — an empty hand, the Pioche as it
  // was, and the Retrait plus any pile this play completed — so the next
  // authoritative view shows the whole refill, Remélange included, as a change
  // it can animate.
  const completedByPlay = getCompletedBuildPileCards(currentState, buildPile) ?? [];
  const optimisticState = gameReducer(currentState, { type: 'PLAY_CARD', buildPile });

  return serializeLocalView(
    {
      ...optimisticState,
      deck: currentState.deck,
      completedBuildPiles: [...currentState.completedBuildPiles, ...completedByPlay],
      players: optimisticState.players.map((player, index) =>
        index === 0 ? { ...player, hand: player.hand.map(() => null) } : player,
      ),
    },
    currentView,
  );
};

export const applyOptimisticDiscardView = (currentView: ClientGameView, discardPile: number): ClientGameView =>
  serializeLocalView(
    gameReducer(cloneGameStateFromView(currentView), {
      type: 'DISCARD_CARD',
      discardPile,
    }),
    currentView,
  );

export const collectDrawTransitions = (previousState: GameState, nextState: GameState): DrawTransition[] => {
  if (previousState.players.length !== nextState.players.length) {
    return [];
  }

  return previousState.players.flatMap((_, playerIndex) => {
    const cards: Card[] = [];
    const handIndices: number[] = [];

    nextState.players[playerIndex].hand.forEach((card, handIndex) => {
      if (previousState.players[playerIndex].hand[handIndex] === null && card !== null) {
        cards.push({ ...card });
        handIndices.push(handIndex);
      }
    });

    return cards.length > 0
      ? [
          {
            cards,
            handIndices,
            playerIndex,
          },
        ]
      : [];
  });
};

/**
 * An opponent's play/discard and the refill of the slot it freed arrive in the
 * same authoritative view, so `collectDrawTransitions` — which only compares
 * null slots — misses that one card: the slot was occupied before and after.
 * Splice it into the opponent's transition (in hand order, so the draw
 * animation stays left-to-right), or create one if they had no other refill.
 *
 * Mutates `drawTransitions` in place and returns it.
 */
export const mergeOpponentRefillTransition = (
  drawTransitions: DrawTransition[],
  previousState: GameState,
  nextState: GameState,
): DrawTransition[] => {
  if (previousState.selectedCard?.source !== 'hand' || previousState.currentPlayerIndex === 0) {
    return drawTransitions;
  }

  const opponentIndex = previousState.currentPlayerIndex;
  const playedSlotIndex = previousState.selectedCard.index;
  const refilledCard = nextState.players[opponentIndex]?.hand[playedSlotIndex];
  if (!refilledCard) {
    return drawTransitions;
  }

  const existing = drawTransitions.find((t) => t.playerIndex === opponentIndex);
  if (existing?.handIndices.includes(playedSlotIndex)) {
    return drawTransitions;
  }

  if (existing) {
    const insertAt = existing.handIndices.findIndex((i) => i > playedSlotIndex);
    const position = insertAt === -1 ? existing.handIndices.length : insertAt;
    existing.cards.splice(position, 0, { ...refilledCard });
    existing.handIndices.splice(position, 0, playedSlotIndex);
  } else {
    drawTransitions.push({
      cards: [{ ...refilledCard }],
      handIndices: [playedSlotIndex],
      playerIndex: opponentIndex,
    });
  }

  return drawTransitions;
};

/** The card a `SELECT_CARD` on `source` would pick up, or null/undefined if there is none. */
export const resolveSelectableCard = (
  player: GameState['players'][number],
  source: 'hand' | 'stock' | 'discard',
  index: number,
  discardPileIndex?: number,
): Card | null | undefined => {
  if (source === 'hand') {
    return player.hand[index];
  }
  if (source === 'stock') {
    return player.stockPile[player.stockPile.length - 1];
  }

  return discardPileIndex === undefined ? null : player.discardPiles[discardPileIndex]?.at(-1);
};

export const inferOpponentTransition = (previousState: GameState, nextState: GameState): OpponentTransition | null => {
  if (previousState.players.length !== nextState.players.length) {
    return null;
  }

  if (previousState.currentPlayerIndex === 0 || !previousState.selectedCard || nextState.selectedCard) {
    return null;
  }

  const opponentPlayerIndex = previousState.currentPlayerIndex;
  const sourceRevealed = previousState.selectedCard.source !== 'hand';
  const previousCompletedCount = previousState.completedBuildPiles.length;
  const completedCards = nextState.completedBuildPiles.slice(previousCompletedCount).map((card) => ({ ...card }));

  const discardPile = nextState.players[opponentPlayerIndex].discardPiles.findIndex(
    (pile, index) => pile.length === previousState.players[opponentPlayerIndex].discardPiles[index].length + 1,
  );
  if (discardPile >= 0) {
    const animationCard = nextState.players[opponentPlayerIndex].discardPiles[discardPile].at(-1);
    const targetPileLength = nextState.players[opponentPlayerIndex].discardPiles[discardPile].length;

    return animationCard
      ? {
          action: { type: 'DISCARD_CARD', discardPile },
          animationCard: { ...animationCard },
          sourceRevealed,
          targetPileLength,
        }
      : null;
  }

  // A play that completes a pile and empties the hand can also run the Pioche
  // dry: the Remélange then pours the Retrait — this pile included — back into
  // the Pioche, so the next view's Retrait is smaller, not longer.
  // Only a Remélange can grow the Pioche or shrink the Retrait.
  const retreatWasReshuffled =
    nextState.deck.length > previousState.deck.length || nextState.completedBuildPiles.length < previousCompletedCount;
  const buildPile = nextState.buildPiles.findIndex((pile, index) => {
    const previousPile = previousState.buildPiles[index];

    return (
      pile.length === previousPile.length + 1 ||
      (previousPile.length === previousState.config.CARD_VALUES_MAX - 1 &&
        pile.length === 0 &&
        (completedCards.length > 0 || retreatWasReshuffled))
    );
  });

  if (buildPile < 0) {
    return null;
  }

  if (completedCards.length === 0 && nextState.buildPiles[buildPile].length === 0) {
    completedCards.push(...previousState.buildPiles[buildPile].map((card) => ({ ...card })), {
      ...previousState.selectedCard.card,
    });
  }

  const animationCard = nextState.buildPiles[buildPile].at(-1) ?? completedCards.at(-1);
  if (!animationCard) {
    return null;
  }

  return {
    action: { type: 'PLAY_CARD', buildPile },
    animationCard: { ...animationCard },
    completedBuildPileIndex: completedCards.length > 0 ? buildPile : undefined,
    completedCards: completedCards.length > 0 ? completedCards : undefined,
    sourceRevealed,
    targetPileLength: nextState.buildPiles[buildPile].length,
  };
};

/**
 * Detect a Remélange between two views and attach it to the refill that went
 * through it. Only a Remélange grows the Pioche, so the Pioche ending up larger
 * than "before minus what was drawn" means the Retrait was poured into it. The
 * Retrait poured back is the previous one plus any pile this move completed
 * (`completedByMove`), which never reached the Retrait in a view of its own.
 *
 * The refill that triggered it belongs to the player now to play (the one who
 * refilled after emptying their hand, or the one starting their turn); it
 * drew whatever the old Pioche still held before the Remélange.
 *
 * Mutates `drawTransitions` in place and returns it.
 */
export const attachReshuffle = (
  drawTransitions: DrawTransition[],
  previousState: GameState,
  nextState: GameState,
  completedByMove: Card[] = [],
): DrawTransition[] => {
  const drawnCount = drawTransitions.reduce((count, transition) => count + transition.cards.length, 0);
  if (drawnCount === 0 || nextState.deck.length + drawnCount <= previousState.deck.length) {
    return drawTransitions;
  }

  const retreatCards = [...previousState.completedBuildPiles, ...completedByMove].map((card) => ({ ...card }));
  if (retreatCards.length === 0) {
    return drawTransitions;
  }

  const transition =
    drawTransitions.find((candidate) => candidate.playerIndex === nextState.currentPlayerIndex) ?? drawTransitions[0];
  transition.reshuffle = {
    drawIndex: Math.min(previousState.deck.length, transition.cards.length),
    cards: retreatCards,
  };

  return drawTransitions;
};

export const scheduleDrawAnimations = (
  driver: Pick<AnimationDriver, 'animateDraws'>,
  drawTransitions: DrawTransition[],
  baseDelay: number = 0,
): void => {
  drawTransitions.forEach((drawTransition) => {
    void driver
      .animateDraws(
        drawTransition.playerIndex,
        drawTransition.cards,
        drawTransition.handIndices,
        500,
        baseDelay,
        drawTransition.reshuffle ?? null,
      )
      .catch((error) => {
        console.warn('Draw animation failed during online transition:', error);
      });
  });
};

export const getMaxDrawAnimationDuration = (
  driver: Pick<AnimationDriver, 'calculateDrawsDuration'>,
  drawTransitions: DrawTransition[],
  baseDelay: number = 0,
): number =>
  drawTransitions.reduce(
    (maxDuration, drawTransition) =>
      Math.max(
        maxDuration,
        driver.calculateDrawsDuration(
          drawTransition.playerIndex,
          drawTransition.handIndices,
          500,
          baseDelay,
          drawTransition.reshuffle ?? null,
        ),
      ),
    0,
  );
