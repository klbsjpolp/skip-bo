import type { Card, GameConfig, GameMessage, GameState, Player, SelectedCard } from '@skipbo/game-core';
import {
  getDefaultPlayerName,
  normalizePlayerName,
  type DisconnectedSeatInfo,
  type LobbySeatInfo,
  type RoomStatus,
  type RoomSummary,
} from '@klbsjpolp/realtime-core';

export interface SelectedCardView extends SelectedCard {
  isHidden?: boolean;
}

export interface ClientGameView {
  buildPiles: Card[][];
  completedBuildPiles: Card[];
  config: GameConfig;
  currentPlayerIndex: number;
  deck: Card[];
  gameIsOver: boolean;
  message: GameMessage;
  players: Player[];
  room: RoomSummary;
  selectedCard: SelectedCardView | null;
  winnerIndex: number | null;
}

export interface SerializeClientGameViewInput {
  connectedSeats: number[];
  currentSeatIndex?: number | null;
  disconnectedSeats?: DisconnectedSeatInfo[];
  expiresAt: string;
  gameState: GameState;
  hostSeatIndex?: number;
  lobbySeats?: LobbySeatInfo[];
  roomCode: string;
  seatCapacity?: number;
  status: RoomStatus;
  version: number;
  viewerSeatIndex: number;
}

export const HIDDEN_CARD: Card = {
  value: 0,
  isSkipBo: false,
};

const OPPONENT_VISIBLE_STOCK_CARDS = 1;

const cloneCard = (card: Card): Card => ({ ...card });

const redactDeck = (deck: Card[]): Card[] => deck.map(() => ({ ...HIDDEN_CARD }));

const revealStockPile = (stockPile: Card[]): Card[] => stockPile.map(cloneCard);

const redactStockPile = (stockPile: Card[], visibleCount: number): Card[] => {
  if (stockPile.length === 0) {
    return [];
  }

  return stockPile.map((card, index) =>
    index >= stockPile.length - visibleCount ? cloneCard(card) : { ...HIDDEN_CARD },
  );
};

const redactHand = (hand: (Card | null)[], isVisible: boolean): (Card | null)[] =>
  hand.map((card) => {
    if (!card) {
      return null;
    }

    return isVisible ? cloneCard(card) : { ...HIDDEN_CARD };
  });

const rotateIndex = (index: number | null, viewerSeatIndex: number, playerCount: number): number | null => {
  if (index === null) {
    return null;
  }

  return (index - viewerSeatIndex + playerCount) % playerCount;
};

/**
 * The seat's name for a status message. `name` is the single display-name
 * channel on the wire: the host sets it for every online seat, and the
 * pre-game placeholder does the same. The default is applied here only for
 * states built outside those paths, which in practice means tests.
 */
const seatName = (player: Player): string | undefined =>
  normalizePlayerName(player.name) ||
  (player.seatIndex !== undefined ? getDefaultPlayerName(player.seatIndex) : undefined);

const getViewMessage = (
  gameState: GameState,
  viewerSeatIndex: number,
  status: RoomStatus,
  connectedSeats: number[],
  players: Player[],
): GameMessage => {
  const playerCount = gameState.players.length;
  const rotatedWinnerIndex = rotateIndex(gameState.winnerIndex, viewerSeatIndex, playerCount);
  const rotatedCurrentPlayerIndex = rotateIndex(gameState.currentPlayerIndex, viewerSeatIndex, playerCount) ?? 0;

  if (status === 'WAITING') {
    return connectedSeats.length < 2 ? { code: 'WAITING_FOR_PLAYERS' } : { code: 'WAITING_FOR_START' };
  }

  if (gameState.gameIsOver) {
    if (rotatedWinnerIndex === 0) return { code: 'YOU_WON' };
    const winner = rotatedWinnerIndex !== null ? players[rotatedWinnerIndex] : undefined;
    const winnerName = winner ? seatName(winner) : undefined;
    return { code: 'OPPONENT_WON', winnerName };
  }

  if (rotatedCurrentPlayerIndex === 0) {
    return gameState.selectedCard ? { code: 'SELECT_DESTINATION' } : { code: 'YOUR_TURN' };
  }

  const currentPlayer = players[rotatedCurrentPlayerIndex];
  const currentPlayerName = currentPlayer ? seatName(currentPlayer) : undefined;
  const stockPileLength = players[rotatedCurrentPlayerIndex]?.stockPile?.length;
  return { code: 'OPPONENT_TURN', playerName: currentPlayerName, stockPileLength };
};

const toSelectedCardView = (
  selectedCard: SelectedCard | null,
  viewerSeatIndex: number,
  currentPlayerIndex: number,
  playerCount: number,
): SelectedCardView | null => {
  if (!selectedCard) {
    return null;
  }

  const rotatedCurrentPlayerIndex = rotateIndex(currentPlayerIndex, viewerSeatIndex, playerCount) ?? 0;
  const isLocalSelection = rotatedCurrentPlayerIndex === 0;
  const card = isLocalSelection || selectedCard.source !== 'hand' ? cloneCard(selectedCard.card) : { ...HIDDEN_CARD };

  return {
    ...selectedCard,
    card,
    isHidden: !isLocalSelection && selectedCard.source === 'hand',
  };
};

/**
 * Produce the redacted, viewer-relative game view for a single seat. Run by the
 * host-authoritative client for every seat (including itself). Opponent hands
 * and hidden stock cards are replaced with HIDDEN_CARD so the wire never carries
 * an opponent's secret information.
 */
export const serializeClientGameView = ({
  connectedSeats,
  currentSeatIndex = null,
  disconnectedSeats = [],
  expiresAt,
  gameState,
  hostSeatIndex = 0,
  lobbySeats = [],
  roomCode,
  seatCapacity = gameState.players.length,
  status,
  version,
  viewerSeatIndex,
}: SerializeClientGameViewInput): ClientGameView => {
  const playerCount = gameState.players.length;
  const sourcePlayers = gameState.players
    .map((player, index) => ({
      player,
      relativeSeatIndex: rotateIndex(index, viewerSeatIndex, playerCount) ?? 0,
    }))
    .sort((left, right) => left.relativeSeatIndex - right.relativeSeatIndex);
  const players: Player[] = sourcePlayers.map(({ player, relativeSeatIndex }) => {
    const role = relativeSeatIndex === 0 ? 'local' : 'opponent';

    return {
      ...player,
      hand: redactHand(player.hand, role === 'local'),
      isAI: role === 'opponent',
      stockPile:
        role === 'local'
          ? revealStockPile(player.stockPile)
          : redactStockPile(player.stockPile, OPPONENT_VISIBLE_STOCK_CARDS),
    };
  });

  return {
    buildPiles: gameState.buildPiles.map((pile) => pile.map(cloneCard)),
    completedBuildPiles: gameState.completedBuildPiles.map(cloneCard),
    config: gameState.config,
    currentPlayerIndex: rotateIndex(gameState.currentPlayerIndex, viewerSeatIndex, playerCount) ?? 0,
    deck: redactDeck(gameState.deck),
    gameIsOver: gameState.gameIsOver,
    message: getViewMessage(gameState, viewerSeatIndex, status, connectedSeats, players),
    players,
    room: {
      connectedSeats,
      currentSeatIndex,
      disconnectedSeats,
      expiresAt,
      hostSeatIndex,
      lobbySeats,
      roomCode,
      seatCapacity,
      status,
      version,
    },
    selectedCard: toSelectedCardView(
      gameState.selectedCard,
      viewerSeatIndex,
      gameState.currentPlayerIndex,
      playerCount,
    ),
    winnerIndex: rotateIndex(gameState.winnerIndex, viewerSeatIndex, playerCount),
  };
};
