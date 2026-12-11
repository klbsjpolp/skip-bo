import { DEFAULT_AI_DIFFICULTY, isAiDifficulty, type AiDifficulty } from '@/ai/aiDifficulty';

/**
 * Settings for a local game against the AI, chosen in the New Game dialog and
 * persisted so the next game (and "Rejouer") reuses them. Read once when a
 * local game screen mounts — the game machine never reads storage itself.
 *
 * The stock size is stored separately by game-core (`STOCK_STORAGE_KEY`)
 * because online rooms share it.
 */
export const OPPONENT_COUNTS = [1, 2, 3] as const;

export type OpponentCount = (typeof OPPONENT_COUNTS)[number];

export interface LocalGameSettings {
  opponentCount: OpponentCount;
  aiDifficulty: AiDifficulty;
}

export const LOCAL_GAME_SETTINGS_STORAGE_KEY = 'skipbo_local_game_settings';

export const DEFAULT_LOCAL_GAME_SETTINGS: LocalGameSettings = {
  opponentCount: 1,
  aiDifficulty: DEFAULT_AI_DIFFICULTY,
};

const isOpponentCount = (value: unknown): value is OpponentCount =>
  typeof value === 'number' && (OPPONENT_COUNTS as readonly number[]).includes(value);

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
    return {
      opponentCount: isOpponentCount(parsed.opponentCount)
        ? parsed.opponentCount
        : DEFAULT_LOCAL_GAME_SETTINGS.opponentCount,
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
