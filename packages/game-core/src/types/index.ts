export interface Card {
  value: number;
  isSkipBo: boolean;
}

export interface Player {
  name?: string;
  isAI: boolean;
  seatIndex?: number;
  stockPile: Card[];
  hand: (Card | null)[]; // length always 5
  discardPiles: Card[][];
}

/**
 * Semantic status-message code plus interpolation params. The rules layer
 * only ever emits codes; user-facing text (French today, i18n-able tomorrow)
 * is rendered in the web layer (`apps/web/src/game/gameMessages.ts`).
 *
 * The first group is produced by the game-core reducer; the second group is
 * viewer-relative and produced by the online view layer (`skipbo-runtime`)
 * and the web shell.
 */
export type GameMessage =
  | { code: 'GAME_START' }
  | { code: 'INVALID_MOVE' }
  | { code: 'INVALID_MOVE_NO_SELECTION' }
  | { code: 'INVALID_MOVE_CANNOT_PLAY' }
  | { code: 'INVALID_MOVE_MUST_DISCARD_FROM_HAND' }
  | { code: 'INVALID_CARD_VALUE' }
  | { code: 'SELECT_CARD' }
  | { code: 'SELECT_DESTINATION' }
  | { code: 'AI_PLAYING' }
  | { code: 'CARD_PLAYED' }
  | { code: 'TURN_ENDED'; previousPlayerIsAI: boolean; nextPlayerIsAI: boolean }
  | { code: 'GAME_WON'; winnerIsAI: boolean }
  | { code: 'DEBUG_AI_HAND_SET' }
  | { code: 'DEBUG_BUILD_PILE_READY' }
  | { code: 'DEBUG_HAND_SKIPBO_FILLED' }
  | { code: 'DEBUG_STOCK_PILE_CLEARED' }
  | { code: 'DEBUG_AI_STOCK_PILE_CLEARED' }
  | { code: 'WAITING_FOR_PLAYERS' }
  | { code: 'WAITING_FOR_START' }
  | { code: 'YOU_WON' }
  | { code: 'OPPONENT_WON'; winnerName?: string }
  | { code: 'YOUR_TURN' }
  | { code: 'OPPONENT_TURN'; playerName?: string; stockPileLength?: number }
  | { code: 'CONNECTING'; roomCode?: string };

export interface GameState {
  deck: Card[];
  buildPiles: Card[][];
  completedBuildPiles: Card[]; // Cards from completed build piles waiting to be reshuffled
  players: Player[];
  currentPlayerIndex: number;
  gameIsOver: boolean;
  winnerIndex: number | null;
  selectedCard: SelectedCard | null;
  message: GameMessage;
  config: GameConfig;
}

export interface SelectedCard {
  card: Card;
  source: 'hand' | 'stock' | 'discard';
  index: number;
  discardPileIndex?: number;
  plannedBuildPileIndex?: number;
  plannedDiscardPileIndex?: number;
}

export interface MoveResult {
  success: boolean;
  message: string;
  gameOver?: boolean;
  winnerIndex?: number;
}

export type ThemeStatus = 'NEW' | 'UPDATED' | null;

export const themes = [
  // `status` is widened to ThemeStatus here so the 'NEW' and 'UPDATED' badges
  // stay valid capabilities even while no theme currently uses them.
  { value: 'theme-rummy' as const, label: 'Rummy', icon: 'Star', status: null as ThemeStatus },
  { value: 'theme-azulejos' as const, label: 'Azulejos', icon: 'Grid2x2', status: 'NEW' },
  { value: 'theme-midnight' as const, label: 'Minuit', icon: 'Moon', status: 'UPDATED' },
  { value: 'theme-origami' as const, label: 'Origami', icon: 'Bird', status: 'UPDATED' },
  { value: 'theme-memphis' as const, label: 'Memphis', icon: 'Shapes', status: 'NEW' },
  { value: 'theme-rainbow' as const, label: 'Arc-en-ciel', icon: 'Rainbow', status: null },
  { value: 'theme-metro' as const, label: 'Metro', icon: 'Building2', status: null },
  { value: 'theme-neon' as const, label: 'Néon', icon: 'Lightbulb', status: 'UPDATED' },
  { value: 'theme-retro' as const, label: 'Rétro', icon: 'Radio', status: 'UPDATED' },
  { value: 'theme-retro-space' as const, label: 'Espace', icon: 'Rocket', status: null },
  { value: 'theme-cinema' as const, label: 'Cinéma', icon: 'Film', status: null },
  { value: 'theme-glass' as const, label: 'Vitrail', icon: 'Church', status: 'NEW' },
  { value: 'theme-nordic' as const, label: 'Nordique', icon: 'Snowflake', status: 'NEW' },
  { value: 'theme-minecraft' as const, label: 'Minecraft', icon: 'Blocks', status: 'UPDATED' },
  { value: 'theme-steampunk' as const, label: 'Steampunk', icon: 'Cog', status: null },
  { value: 'theme-f1' as const, label: 'Formule 1', icon: 'Flag', status: null },
  { value: 'theme-picado' as const, label: 'Picado', icon: 'Flower2', status: 'NEW' },
  { value: 'theme-noel' as const, label: 'Noël', icon: 'Gift', status: 'NEW' },
] as const;

export type ThemeDetail = (typeof themes)[number];
export type Theme = ThemeDetail['value'];

export interface GameConfig {
  DECK_SIZE: number;
  SKIP_BO_CARDS: number;
  CARD_COPIES_PER_RANK: number;
  HAND_SIZE: number;
  STOCK_SIZE: number;
  BUILD_PILES_COUNT: number;
  DISCARD_PILES_COUNT: number;
  CARD_VALUES_MIN: number;
  CARD_VALUES_MAX: number;
  CARD_VALUES_SKIP_BO: number;
}
