import { isAiDifficulty } from '@/ai/aiDifficulty';
import type { GameStatsPlayer, GameStatsRecord } from '@/monitoring/gameStats';

/**
 * Per-device, browsable history of finished games. This is the "persistent"
 * half of game stats; the "centralized global" half is the Sentry report in
 * {@link import('@/monitoring/gameAnalytics')}. Each device keeps its own log
 * of the games it played, capped to the most recent {@link MAX_RECORDS}.
 *
 * The envelope version only changes when the envelope itself does. Records
 * carry their own `schemaVersion` and are parsed forgivingly: fields added
 * after v1 are optional, and a v1 record is upgraded in memory by
 * {@link normalizeGameStatsRecord} rather than discarded.
 */

const STORAGE_KEY = 'skipbo_game_stats';
const SCHEMA_VERSION = 1;
const MAX_RECORDS = 100;

interface PersistedEnvelope {
  version: number;
  games: GameStatsRecord[];
}

const isRecordObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object';

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const normalizePlayer = (value: unknown, index: number): GameStatsPlayer | null => {
  if (!isRecordObject(value)) return null;
  if (typeof value.name !== 'string' || typeof value.isAI !== 'boolean') return null;
  if (typeof value.leftoverStock !== 'number' || typeof value.turns !== 'number') return null;

  const leftoverStock = value.leftoverStock;
  const startStock = typeof value.startStock === 'number' ? value.startStock : leftoverStock;
  return {
    index,
    ...(isNonNegativeInteger(value.seatIndex) ? { seatIndex: value.seatIndex } : {}),
    name: value.name,
    isAI: value.isAI,
    startStock,
    leftoverStock,
    cardsCleared: typeof value.cardsCleared === 'number' ? value.cardsCleared : Math.max(0, startStock - leftoverStock),
    turns: value.turns,
    playTimeMs: typeof value.playTimeMs === 'number' ? value.playTimeMs : 0,
    isWinner: value.isWinner === true,
  };
};

/**
 * Validates one stored record and upgrades it to the current shape, or returns
 * `null` when it is unusable. Required: the v1 identity/timing fields and a
 * well-formed player list. Optional fields are kept only when valid.
 *
 * `viewerIndex` for a record written before it existed: a local game's human
 * is always player 0; an online record is ambiguous (a guest stored the host's
 * record as-is, where player 0 is the host), so its viewer stays unknown.
 */
export const normalizeGameStatsRecord = (value: unknown): GameStatsRecord | null => {
  if (!isRecordObject(value)) return null;
  if (
    typeof value.id !== 'string' ||
    typeof value.startedAt !== 'string' ||
    typeof value.endedAt !== 'string' ||
    typeof value.totalTurns !== 'number' ||
    !Array.isArray(value.players)
  ) {
    return null;
  }

  const players: GameStatsPlayer[] = [];
  for (const [index, candidate] of value.players.entries()) {
    const player = normalizePlayer(candidate, index);
    if (!player) return null;
    players.push(player);
  }
  if (players.length === 0) return null;

  const mode = value.mode === 'online' ? 'online' : 'local';
  const winnerIndex =
    isNonNegativeInteger(value.winnerIndex) && value.winnerIndex < players.length ? value.winnerIndex : null;
  const winner = winnerIndex !== null ? players[winnerIndex] : null;

  let viewerIndex: number | null;
  if (value.viewerIndex === undefined) {
    viewerIndex = mode === 'local' ? 0 : null;
  } else {
    viewerIndex =
      isNonNegativeInteger(value.viewerIndex) && value.viewerIndex < players.length ? value.viewerIndex : null;
  }

  return {
    id: value.id,
    schemaVersion: typeof value.schemaVersion === 'number' ? value.schemaVersion : 1,
    appVersion: typeof value.appVersion === 'string' ? value.appVersion : '',
    mode,
    startedAt: value.startedAt,
    endedAt: value.endedAt,
    durationMs: typeof value.durationMs === 'number' ? Math.max(0, value.durationMs) : 0,
    totalTurns: value.totalTurns,
    playerCount: players.length,
    stockSize: typeof value.stockSize === 'number' ? value.stockSize : (players[0]?.startStock ?? 0),
    winnerIndex,
    winnerName: winner ? winner.name : null,
    winnerIsAI: winner ? winner.isAI : null,
    players,
    viewerIndex,
    ...(mode === 'local' && players.some((player) => player.isAI) ? resolveLocalDifficulty(value.aiDifficulty) : {}),
  };
};

/**
 * A local record's difficulty. Records written before difficulties existed
 * carry none, and every one of those games was played against the single
 * profile that is now `hard` (D-009), so they count as `hard`.
 */
const resolveLocalDifficulty = (value: unknown): Pick<GameStatsRecord, 'aiDifficulty'> => {
  if (value === undefined) return { aiDifficulty: 'hard' };
  return isAiDifficulty(value) ? { aiDifficulty: value } : {};
};

/** Returns the saved games, newest last, or an empty array if none/corrupt. */
export const loadGameStatsHistory = (): GameStatsRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as Partial<PersistedEnvelope>;
    if (parsed.version !== SCHEMA_VERSION || !Array.isArray(parsed.games)) {
      localStorage.removeItem(STORAGE_KEY);
      return [];
    }

    return parsed.games
      .map((game) => normalizeGameStatsRecord(game))
      .filter((game): game is GameStatsRecord => game !== null);
  } catch {
    return [];
  }
};

/** Appends one finished game, trims to the cap, and persists. */
export const appendGameStatsRecord = (record: GameStatsRecord): void => {
  try {
    // A record relayed twice (the host replays it after a reconnect) is one game.
    const history = loadGameStatsHistory();
    if (history.some((game) => game.id === record.id)) {
      return;
    }
    const games = [...history, record].slice(-MAX_RECORDS);
    const envelope: PersistedEnvelope = { version: SCHEMA_VERSION, games };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    /* storage unavailable, fail silently */
  }
};

export const clearGameStatsHistory = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
};
