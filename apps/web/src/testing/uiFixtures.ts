import type { Card, GameConfig, GameState, Player, SelectedCard } from '@skipbo/game-core';
import type { GameStatsMode, GameStatsRecord } from '@/monitoring/gameStats';

export const uiFixtureNames = [
  'ready-human',
  'selected-hand',
  'ai-turn',
  'retreat-filled',
  'victory-human',
  'one-of-each',
  'ready-human-3p',
  'ai-turn-4p',
  'victory-ai-4p',
] as const;

export type UiFixtureName = (typeof uiFixtureNames)[number];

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

const buildDeck = (count: number, offset = 0): Card[] =>
  Array.from({ length: count }, (_, index) => card(((index + offset) % 12) + 1));

const createPlayer = ({
  isAI,
  stockPile,
  hand,
  discardPiles,
}: {
  isAI: boolean;
  stockPile: Card[];
  hand: (Card | null)[];
  discardPiles: Card[][];
}): Player => ({
  isAI,
  stockPile,
  hand,
  discardPiles,
});

const createBaseState = (): GameState => ({
  deck: buildDeck(42, 2),
  buildPiles: [[], [card(1), card(2), card(3)], [card(1), card(2), card(3), card(4)], []],
  completedBuildPiles: [],
  players: [
    createPlayer({
      isAI: false,
      stockPile: [card(12), card(11), card(10), card(9), card(8), card(7)],
      hand: [card(1), card(5), card(7), card(0, true), card(12)],
      discardPiles: [[card(3), card(0, true)], [card(8)], [], [card(2), card(0, true), card(6)]],
    }),
    createPlayer({
      isAI: true,
      stockPile: [card(4), card(6), card(8), card(10), card(12)],
      hand: [card(2), card(4), card(6), card(8), card(10)],
      discardPiles: [[card(11)], [], [card(5)], []],
    }),
  ],
  currentPlayerIndex: 0,
  gameIsOver: false,
  winnerIndex: null,
  selectedCard: null,
  message: { code: 'SELECT_CARD' },
  config: FIXTURE_CONFIG,
});

const createSelectedHandCard = (): SelectedCard => ({
  card: card(1),
  source: 'hand',
  index: 0,
});

const createReadyHumanFixture = (): GameState => ({
  ...createBaseState(),
  message: { code: 'SELECT_CARD' },
});

const createSelectedHandFixture = (): GameState => {
  const state = createBaseState();
  state.players[0].hand = [createSelectedHandCard().card, card(5), card(0, true), card(9), card(12)];
  state.buildPiles = [[], [], [card(1), card(2), card(3), card(4)], []];
  state.selectedCard = createSelectedHandCard();
  state.message = { code: 'SELECT_DESTINATION' };
  return state;
};

const createAiTurnFixture = (): GameState => ({
  ...createBaseState(),
  currentPlayerIndex: 1,
  message: { code: 'AI_PLAYING' },
});

const createRetreatFilledFixture = (): GameState => ({
  ...createBaseState(),
  completedBuildPiles: [card(2), card(5), card(7, true), card(9), card(11)],
  message: { code: 'SELECT_CARD' },
});

const createVictoryHumanFixture = (): GameState => {
  const state = createBaseState();
  state.players[0].stockPile = [];
  state.gameIsOver = true;
  state.winnerIndex = 0;
  state.message = { code: 'GAME_WON', winnerIsAI: false };
  return state;
};

const createOneOfEachFixture = (): GameState => {
  const state = createBaseState();
  state.buildPiles = [[card(1)], [card(1), card(2)], [card(1), card(2), card(3)], [card(1), card(2), card(3), card(4)]];
  state.completedBuildPiles = [card(0, true)];
  state.players[0].hand = [card(5), card(6), card(7), card(8), card(0, true)];
  state.players[0].discardPiles = [
    [card(1), card(5), card(9)],
    [card(2), card(6), card(10)],
    [card(3), card(7), card(11)],
    [card(4), card(8), card(12)],
  ];
  state.players[1].discardPiles = [
    [card(1), card(2), card(3)],
    [card(4), card(5), card(6)],
    [card(7), card(8), card(9)],
    [card(10), card(11), card(12)],
  ];

  return state;
};

// Tables of 3 and 4 seats: the human (`players[0]`) against 2 or 3 AIs, each
// AI seat with its own public piles so the compact seat summaries can be told
// apart. Built on the heads-up base so the human's area and the center table
// match `ready-human`.
const extraAiSeats: Player[] = [
  createPlayer({
    isAI: true,
    stockPile: [card(9), card(3), card(0, true), card(7)],
    hand: [card(1), card(3), null, card(9), card(11)],
    discardPiles: [[card(6), card(12)], [card(2)], [], [card(4), card(5), card(9)]],
  }),
  createPlayer({
    isAI: true,
    stockPile: [card(5), card(5), card(8), card(2), card(10), card(1), card(11)],
    hand: [card(7), card(0, true), card(2), card(6), card(4)],
    discardPiles: [[], [card(10)], [card(3), card(0, true)], [card(8)]],
  }),
];

const createMultiSeatState = (playerCount: 3 | 4): GameState => {
  const state = createBaseState();
  state.players = [...state.players, ...extraAiSeats.slice(0, playerCount - 2)];
  return state;
};

const createReadyHuman3pFixture = (): GameState => createMultiSeatState(3);

const createAiTurn4pFixture = (): GameState => ({
  ...createMultiSeatState(4),
  currentPlayerIndex: 2,
  message: { code: 'AI_PLAYING' },
});

const createVictoryAi4pFixture = (): GameState => {
  const state = createMultiSeatState(4);
  state.players[3].stockPile = [];
  state.currentPlayerIndex = 3;
  state.gameIsOver = true;
  state.winnerIndex = 3;
  state.message = { code: 'GAME_WON', winnerIsAI: true };
  return state;
};

const fixtureFactories: Record<UiFixtureName, () => GameState> = {
  'ready-human': createReadyHumanFixture,
  'selected-hand': createSelectedHandFixture,
  'ai-turn': createAiTurnFixture,
  'retreat-filled': createRetreatFilledFixture,
  'victory-human': createVictoryHumanFixture,
  'one-of-each': createOneOfEachFixture,
  'ready-human-3p': createReadyHuman3pFixture,
  'ai-turn-4p': createAiTurn4pFixture,
  'victory-ai-4p': createVictoryAi4pFixture,
};

export const getRequestedUiFixtureName = (): UiFixtureName | null => {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return null;
  }

  const fixture = new URLSearchParams(window.location.search).get('fixture');
  return uiFixtureNames.find((name) => name === fixture) ?? null;
};

export const getUiFixture = (fixtureName: UiFixtureName): GameState => fixtureFactories[fixtureName]();

// Deterministic finished-game record for the stats-dialog visual baseline.
// Fixed timestamps/durations keep the screenshot stable; the start time is also
// timezone-pinned by the spec since it is rendered with the local locale. The
// header differs by mode (online shows the player count + version), so the mode
// is parameterized to cover both variants. Online play is human-vs-human, so the
// opponent is a named human rather than the AI used locally.
const STATS_DIALOG_FIXTURE_START = '2026-06-25T14:03:00.000Z';

export const getStatsDialogFixtureRecord = (mode: GameStatsMode = 'local'): GameStatsRecord => {
  const isOnline = mode === 'online';
  return {
    id: 'fixture-game',
    schemaVersion: 1,
    appVersion: 'v1.0.0',
    mode,
    startedAt: STATS_DIALOG_FIXTURE_START,
    endedAt: new Date(Date.parse(STATS_DIALOG_FIXTURE_START) + 510_000).toISOString(),
    durationMs: 510_000,
    totalTurns: 24,
    playerCount: 2,
    stockSize: 30,
    winnerIndex: 0,
    winnerName: isOnline ? 'Alice' : 'Joueur',
    winnerIsAI: false,
    players: [
      {
        index: 0,
        name: isOnline ? 'Alice' : 'Joueur',
        isAI: false,
        startStock: 30,
        leftoverStock: 0,
        cardsCleared: 30,
        turns: 12,
        playTimeMs: 270_000,
        isWinner: true,
      },
      {
        index: 1,
        name: isOnline ? 'Bob' : 'IA',
        isAI: !isOnline,
        startStock: 30,
        leftoverStock: 7,
        cardsCleared: 23,
        turns: 12,
        playTimeMs: 240_000,
        isWinner: false,
      },
    ],
  };
};

/** Reads the stats-dialog fixture mode from the URL (`?statsMode=online`). */
export const getRequestedStatsDialogMode = (): GameStatsMode => {
  if (typeof window === 'undefined') {
    return 'local';
  }
  return new URLSearchParams(window.location.search).get('statsMode') === 'online' ? 'online' : 'local';
};
