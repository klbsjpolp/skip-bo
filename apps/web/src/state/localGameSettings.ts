import { DEFAULT_AI_DIFFICULTY, isAiDifficulty, type AiDifficulty } from '@/ai/aiDifficulty';

/**
 * Settings for a local game, chosen in the New Game dialog and
 * persisted so the next game (and "Rejouer") reuses them. Read once when a
 * local game screen mounts — the game machine never reads storage itself.
 *
 * The stock size is stored separately by game-core (`STOCK_STORAGE_KEY`)
 * because online rooms share it.
 */
export const OPPONENT_COUNTS = [0, 1, 2, 3] as const;

export type OpponentCount = (typeof OPPONENT_COUNTS)[number];

/** A table has 2 to 4 seats, so 1 to 3 opponents, AIs and humans together. */
const MAX_OPPONENTS = 3;

export interface LocalGameSettings {
  /** AI opponents. The name predates human ones and is kept for stored settings. */
  opponentCount: OpponentCount;
  /** Humans sharing the device, besides the first player. */
  humanOpponentCount: OpponentCount;
  aiDifficulty: AiDifficulty;
}

export const LOCAL_GAME_SETTINGS_STORAGE_KEY = 'skipbo_local_game_settings';

export const DEFAULT_LOCAL_GAME_SETTINGS: LocalGameSettings = {
  opponentCount: 1,
  humanOpponentCount: 0,
  aiDifficulty: DEFAULT_AI_DIFFICULTY,
};

const isOpponentCount = (value: unknown): value is OpponentCount =>
  typeof value === 'number' && (OPPONENT_COUNTS as readonly number[]).includes(value);

const isValidTable = (opponents: number): boolean => opponents >= 1 && opponents <= MAX_OPPONENTS;

/**
 * Sets one kind of opponent and adjusts the other just enough to keep a table
 * that can be dealt: at least one opponent, at most three.
 */
export const setOpponentCount = (
  settings: LocalGameSettings,
  kind: 'opponentCount' | 'humanOpponentCount',
  count: OpponentCount,
): LocalGameSettings => {
  const otherKind = kind === 'opponentCount' ? 'humanOpponentCount' : 'opponentCount';
  const other = Math.min(Math.max(settings[otherKind], count === 0 ? 1 : 0), MAX_OPPONENTS - count) as OpponentCount;
  return { ...settings, [kind]: count, [otherKind]: other };
};

const getStorage = (): Storage | null => {
  try {
    return typeof globalThis === 'object' && 'localStorage' in globalThis && globalThis.localStorage
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
};

export function loadLocalGameSettings(): LocalGameSettings {
  try {
    const raw = getStorage()?.getItem(LOCAL_GAME_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_LOCAL_GAME_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<Record<keyof LocalGameSettings, unknown>>;
    const opponentCount = isOpponentCount(parsed.opponentCount)
      ? parsed.opponentCount
      : DEFAULT_LOCAL_GAME_SETTINGS.opponentCount;
    const humanOpponentCount = isOpponentCount(parsed.humanOpponentCount)
      ? parsed.humanOpponentCount
      : DEFAULT_LOCAL_GAME_SETTINGS.humanOpponentCount;
    const { opponentCount: defaultAis, humanOpponentCount: defaultHumans } = DEFAULT_LOCAL_GAME_SETTINGS;
    return {
      ...(isValidTable(opponentCount + humanOpponentCount)
        ? { opponentCount, humanOpponentCount }
        : { opponentCount: defaultAis, humanOpponentCount: defaultHumans }),
      aiDifficulty: isAiDifficulty(parsed.aiDifficulty)
        ? parsed.aiDifficulty
        : DEFAULT_LOCAL_GAME_SETTINGS.aiDifficulty,
    };
  } catch {
    return DEFAULT_LOCAL_GAME_SETTINGS;
  }
}

export function saveLocalGameSettings(settings: LocalGameSettings): void {
  try {
    getStorage()?.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage full or blocked — the setting simply isn't remembered */
  }
}
