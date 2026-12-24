import type { AiDifficulty } from '@/ai/aiDifficulty';
import type { GameStatsMode, GameStatsPlayer, GameStatsRecord } from '@/monitoring/gameStats';

/**
 * Pure aggregation over the per-device game history (see `gameStatsHistory`)
 * for the statistics & history screen. Everything here is computed from the
 * viewer's point of view: a record whose viewer is unknown (a v1 online record, or a local game shared by several humans)
 * still counts as a game played, but never as a win or a loss.
 */

export type GameOutcome = 'win' | 'loss' | 'unknown';

export interface GameHistoryFilter {
  mode: 'all' | GameStatsMode;
  /** Local games only; any value but `'all'` excludes online games. */
  aiDifficulty: 'all' | AiDifficulty;
  /** Local games only; any value but `'all'` excludes online games. */
  opponentCount: 'all' | number;
}

export const DEFAULT_GAME_HISTORY_FILTER: GameHistoryFilter = {
  mode: 'all',
  aiDifficulty: 'all',
  opponentCount: 'all',
};

export interface GameStatsSummary {
  gamesPlayed: number;
  /** Games whose outcome for the viewer is known. */
  decidedGames: number;
  wins: number;
  losses: number;
  /** `wins / decidedGames`, or null with no decided game. */
  winRate: number | null;
  /** Consecutive wins ending with the most recent decided game. */
  currentWinStreak: number;
  bestWinStreak: number;
  averageDurationMs: number | null;
  averageWinDurationMs: number | null;
  fastestWinDurationMs: number | null;
  /** Average number of turns the viewer took per game. */
  averageTurns: number | null;
}

export interface GameHistoryEntry {
  id: string;
  endedAt: string;
  mode: GameStatsMode;
  outcome: GameOutcome;
  durationMs: number;
  opponentCount: number;
  opponentNames: string[];
  humanCount: number;
  aiDifficulty: AiDifficulty | null;
  /** The viewer's stock cards left at the end, or null when unknown. */
  cardsLeft: number | null;
  winnerName: string | null;
  record: GameStatsRecord;
}

export const getViewerPlayer = (record: GameStatsRecord): GameStatsPlayer | null => {
  const { viewerIndex } = record;
  if (viewerIndex === null || viewerIndex === undefined) return null;
  return record.players[viewerIndex] ?? null;
};

export const getGameOutcome = (record: GameStatsRecord): GameOutcome => {
  const viewer = getViewerPlayer(record);
  if (!viewer || record.winnerIndex === null) return 'unknown';
  return record.winnerIndex === viewer.index ? 'win' : 'loss';
};

export const getOpponentCount = (record: GameStatsRecord): number => Math.max(0, record.players.length - 1);

const endedAtMs = (record: GameStatsRecord): number => {
  const ms = Date.parse(record.endedAt);
  return Number.isNaN(ms) ? 0 : ms;
};

/** Oldest first; stable for records sharing an end instant. */
export const sortChronologically = (records: readonly GameStatsRecord[]): GameStatsRecord[] =>
  records
    .map((record, order) => ({ record, order }))
    .sort((left, right) => endedAtMs(left.record) - endedAtMs(right.record) || left.order - right.order)
    .map(({ record }) => record);

export const filterGameRecords = (
  records: readonly GameStatsRecord[],
  filter: GameHistoryFilter,
): GameStatsRecord[] => {
  const localOnly = filter.aiDifficulty !== 'all' || filter.opponentCount !== 'all';
  return records.filter((record) => {
    if (filter.mode !== 'all' && record.mode !== filter.mode) return false;
    if (localOnly && record.mode !== 'local') return false;
    if (filter.aiDifficulty !== 'all' && record.aiDifficulty !== filter.aiDifficulty) return false;
    if (filter.opponentCount !== 'all' && getOpponentCount(record) !== filter.opponentCount) return false;
    return true;
  });
};

const average = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

export const summarizeGameRecords = (records: readonly GameStatsRecord[]): GameStatsSummary => {
  const chronological = sortChronologically(records);
  let wins = 0;
  let losses = 0;
  let streak = 0;
  let bestWinStreak = 0;
  const winDurations: number[] = [];
  const viewerTurns: number[] = [];

  for (const record of chronological) {
    const outcome = getGameOutcome(record);
    const viewer = getViewerPlayer(record);
    if (viewer) viewerTurns.push(viewer.turns);

    if (outcome === 'win') {
      wins += 1;
      streak += 1;
      bestWinStreak = Math.max(bestWinStreak, streak);
      winDurations.push(record.durationMs);
    } else if (outcome === 'loss') {
      losses += 1;
      streak = 0;
    }
    // An unknown outcome neither extends nor breaks a streak.
  }

  const decidedGames = wins + losses;
  return {
    gamesPlayed: records.length,
    decidedGames,
    wins,
    losses,
    winRate: decidedGames === 0 ? null : wins / decidedGames,
    currentWinStreak: streak,
    bestWinStreak,
    averageDurationMs: average(records.map((record) => record.durationMs)),
    averageWinDurationMs: average(winDurations),
    fastestWinDurationMs: winDurations.length === 0 ? null : Math.min(...winDurations),
    averageTurns: average(viewerTurns),
  };
};

export const toGameHistoryEntry = (record: GameStatsRecord): GameHistoryEntry => {
  const viewer = getViewerPlayer(record);
  const opponents = viewer ? record.players.filter((player) => player.index !== viewer.index) : record.players;
  return {
    id: record.id,
    endedAt: record.endedAt,
    mode: record.mode,
    outcome: getGameOutcome(record),
    durationMs: record.durationMs,
    opponentCount: getOpponentCount(record),
    opponentNames: opponents.map((player) => player.name),
    humanCount: record.players.filter((player) => !player.isAI).length,
    aiDifficulty: record.aiDifficulty ?? null,
    cardsLeft: viewer ? viewer.leftoverStock : null,
    winnerName: record.winnerName,
    record,
  };
};

/** The rows of the history list, newest first. */
export const toGameHistoryEntries = (records: readonly GameStatsRecord[]): GameHistoryEntry[] =>
  sortChronologically(records).reverse().map(toGameHistoryEntry);

/** Opponent counts and AI difficulties present among the local games, sorted. */
export const getLocalFilterOptions = (
  records: readonly GameStatsRecord[],
  difficultyOrder: readonly AiDifficulty[],
): { opponentCounts: number[]; aiDifficulties: AiDifficulty[] } => {
  const local = records.filter((record) => record.mode === 'local');
  const opponentCounts = [...new Set(local.map(getOpponentCount))].sort((left, right) => left - right);
  const present = new Set(local.map((record) => record.aiDifficulty));
  return { opponentCounts, aiDifficulties: difficultyOrder.filter((difficulty) => present.has(difficulty)) };
};
