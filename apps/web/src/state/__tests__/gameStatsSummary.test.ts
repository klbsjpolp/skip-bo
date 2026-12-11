import { describe, expect, it } from 'vitest';

import { AI_DIFFICULTIES } from '@/ai/aiDifficulty';
import type { GameStatsPlayer, GameStatsRecord } from '@/monitoring/gameStats';
import {
  DEFAULT_GAME_HISTORY_FILTER,
  filterGameRecords,
  getGameOutcome,
  getLocalFilterOptions,
  getOpponentCount,
  getViewerPlayer,
  sortChronologically,
  summarizeGameRecords,
  toGameHistoryEntries,
  toGameHistoryEntry,
} from '../gameStatsSummary';

const player = (index: number, overrides: Partial<GameStatsPlayer> = {}): GameStatsPlayer => ({
  index,
  name: index === 0 ? 'Joueur' : `IA ${index}`,
  isAI: index !== 0,
  startStock: 10,
  leftoverStock: 5,
  cardsCleared: 5,
  turns: 4,
  playTimeMs: 1000,
  isWinner: false,
  ...overrides,
});

interface RecordOptions {
  id: string;
  /** Minutes after the epoch the game ended; orders records. */
  endedAtMin: number;
  winnerIndex?: number | null;
  viewerIndex?: number | null;
  mode?: GameStatsRecord['mode'];
  playerCount?: number;
  durationMs?: number;
  aiDifficulty?: GameStatsRecord['aiDifficulty'];
}

const record = ({
  id,
  endedAtMin,
  winnerIndex = 0,
  viewerIndex = 0,
  mode = 'local',
  playerCount = 2,
  durationMs = 60_000,
  aiDifficulty,
}: RecordOptions): GameStatsRecord => {
  const players = Array.from({ length: playerCount }, (_, index) =>
    player(index, {
      isWinner: index === winnerIndex,
      leftoverStock: index === winnerIndex ? 0 : 3 + index,
      turns: 4 + index,
    }),
  );
  return {
    id,
    schemaVersion: 2,
    appVersion: 'vTEST',
    mode,
    startedAt: new Date(endedAtMin * 60_000 - durationMs).toISOString(),
    endedAt: new Date(endedAtMin * 60_000).toISOString(),
    durationMs,
    totalTurns: 10,
    playerCount,
    stockSize: 10,
    winnerIndex,
    winnerName: winnerIndex === null ? null : players[winnerIndex].name,
    winnerIsAI: winnerIndex === null ? null : players[winnerIndex].isAI,
    players,
    viewerIndex,
    ...(aiDifficulty ? { aiDifficulty } : {}),
  };
};

describe('viewer and outcome', () => {
  it('finds the viewer and reads a win or a loss from the winner index', () => {
    expect(getViewerPlayer(record({ id: 'a', endedAtMin: 1 }))?.name).toBe('Joueur');
    expect(getGameOutcome(record({ id: 'a', endedAtMin: 1, winnerIndex: 0 }))).toBe('win');
    expect(getGameOutcome(record({ id: 'b', endedAtMin: 1, winnerIndex: 1 }))).toBe('loss');
  });

  it('credits a guest viewer who is not player 0', () => {
    const guest = record({ id: 'g', endedAtMin: 1, mode: 'online', winnerIndex: 1, viewerIndex: 1 });
    expect(getGameOutcome(guest)).toBe('win');
  });

  it('reports an unknown outcome without a viewer, a valid viewer index, or a winner', () => {
    expect(getViewerPlayer(record({ id: 'a', endedAtMin: 1, viewerIndex: null }))).toBeNull();
    expect(getGameOutcome(record({ id: 'a', endedAtMin: 1, viewerIndex: null }))).toBe('unknown');
    expect(getGameOutcome({ ...record({ id: 'b', endedAtMin: 1 }), viewerIndex: undefined })).toBe('unknown');
    expect(getGameOutcome(record({ id: 'c', endedAtMin: 1, viewerIndex: 5 }))).toBe('unknown');
    expect(getGameOutcome(record({ id: 'd', endedAtMin: 1, winnerIndex: null }))).toBe('unknown');
  });

  it('counts every other player as an opponent', () => {
    expect(getOpponentCount(record({ id: 'a', endedAtMin: 1, playerCount: 4 }))).toBe(3);
  });
});

describe('sortChronologically', () => {
  it('orders by end instant, keeping insertion order for ties and unparsable dates', () => {
    const late = record({ id: 'late', endedAtMin: 9 });
    const early = record({ id: 'early', endedAtMin: 2 });
    const tieA = record({ id: 'tieA', endedAtMin: 5 });
    const tieB = record({ id: 'tieB', endedAtMin: 5 });
    const broken = { ...record({ id: 'broken', endedAtMin: 1 }), endedAt: 'not a date' };

    expect(sortChronologically([late, tieA, early, tieB, broken]).map((game) => game.id)).toEqual([
      'broken',
      'early',
      'tieA',
      'tieB',
      'late',
    ]);
  });
});

describe('filterGameRecords', () => {
  const games = [
    record({ id: 'easy-1', endedAtMin: 1, aiDifficulty: 'easy', playerCount: 2 }),
    record({ id: 'hard-3', endedAtMin: 2, aiDifficulty: 'hard', playerCount: 4 }),
    record({ id: 'legacy', endedAtMin: 3, playerCount: 2 }),
    record({ id: 'online', endedAtMin: 4, mode: 'online', playerCount: 2 }),
  ];
  const ids = (filtered: GameStatsRecord[]) => filtered.map((game) => game.id);

  it('keeps everything with the default filter', () => {
    expect(ids(filterGameRecords(games, DEFAULT_GAME_HISTORY_FILTER))).toEqual([
      'easy-1',
      'hard-3',
      'legacy',
      'online',
    ]);
  });

  it('filters by mode', () => {
    expect(ids(filterGameRecords(games, { ...DEFAULT_GAME_HISTORY_FILTER, mode: 'online' }))).toEqual(['online']);
    expect(ids(filterGameRecords(games, { ...DEFAULT_GAME_HISTORY_FILTER, mode: 'local' }))).toEqual([
      'easy-1',
      'hard-3',
      'legacy',
    ]);
  });

  it('filters local games by difficulty, dropping records without one', () => {
    expect(ids(filterGameRecords(games, { ...DEFAULT_GAME_HISTORY_FILTER, aiDifficulty: 'hard' }))).toEqual(['hard-3']);
  });

  it('filters by opponent count, which only applies to local games', () => {
    expect(ids(filterGameRecords(games, { ...DEFAULT_GAME_HISTORY_FILTER, opponentCount: 1 }))).toEqual([
      'easy-1',
      'legacy',
    ]);
  });
});

describe('summarizeGameRecords', () => {
  it('returns an empty summary for no games', () => {
    expect(summarizeGameRecords([])).toEqual({
      gamesPlayed: 0,
      decidedGames: 0,
      wins: 0,
      losses: 0,
      winRate: null,
      currentWinStreak: 0,
      bestWinStreak: 0,
      averageDurationMs: null,
      averageWinDurationMs: null,
      fastestWinDurationMs: null,
      averageTurns: null,
    });
  });

  it('aggregates wins, streaks, durations, and the viewer turns in play order', () => {
    // Stored out of order on purpose: streaks follow the end instant.
    const games = [
      record({ id: 'w4', endedAtMin: 7, winnerIndex: 0, durationMs: 50_000 }),
      record({ id: 'w1', endedAtMin: 1, winnerIndex: 0, durationMs: 100_000 }),
      record({ id: 'w2', endedAtMin: 2, winnerIndex: 0, durationMs: 200_000 }),
      record({ id: 'w3', endedAtMin: 3, winnerIndex: 0, durationMs: 300_000 }),
      record({ id: 'l1', endedAtMin: 4, winnerIndex: 1, durationMs: 400_000 }),
      // Unknown viewer: counts as played, neither extends nor breaks a streak.
      record({ id: 'u1', endedAtMin: 5, winnerIndex: 0, viewerIndex: null, durationMs: 100_000 }),
      record({ id: 'w5', endedAtMin: 6, winnerIndex: 0, durationMs: 50_000 }),
    ];

    const summary = summarizeGameRecords(games);

    expect(summary.gamesPlayed).toBe(7);
    expect(summary.decidedGames).toBe(6);
    expect(summary.wins).toBe(5);
    expect(summary.losses).toBe(1);
    expect(summary.winRate).toBeCloseTo(5 / 6);
    expect(summary.bestWinStreak).toBe(3);
    expect(summary.currentWinStreak).toBe(2);
    expect(summary.averageDurationMs).toBeCloseTo(1_200_000 / 7);
    expect(summary.averageWinDurationMs).toBe(140_000);
    expect(summary.fastestWinDurationMs).toBe(50_000);
    // Viewer (player 0) took 4 turns in each of the 6 games it is known in.
    expect(summary.averageTurns).toBe(4);
  });

  it('resets the current streak after a final loss', () => {
    const summary = summarizeGameRecords([
      record({ id: 'w', endedAtMin: 1, winnerIndex: 0 }),
      record({ id: 'l', endedAtMin: 2, winnerIndex: 1 }),
    ]);
    expect(summary.currentWinStreak).toBe(0);
    expect(summary.bestWinStreak).toBe(1);
    expect(summary.fastestWinDurationMs).toBe(60_000);
  });
});

describe('history entries', () => {
  it('lists games newest first from the viewer point of view', () => {
    const entries = toGameHistoryEntries([
      record({ id: 'old', endedAtMin: 1, aiDifficulty: 'normal', playerCount: 3 }),
      record({ id: 'new', endedAtMin: 2, mode: 'online', winnerIndex: 0, viewerIndex: 1 }),
    ]);

    expect(entries.map((entry) => entry.id)).toEqual(['new', 'old']);
    expect(entries[0]).toMatchObject({
      mode: 'online',
      outcome: 'loss',
      opponentCount: 1,
      opponentNames: ['Joueur'],
      aiDifficulty: null,
      cardsLeft: 4,
      winnerName: 'Joueur',
    });
    expect(entries[1]).toMatchObject({
      outcome: 'win',
      opponentCount: 2,
      opponentNames: ['IA 1', 'IA 2'],
      aiDifficulty: 'normal',
      cardsLeft: 0,
    });
  });

  it('lists every player as an opponent and no cards left when the viewer is unknown', () => {
    const entry = toGameHistoryEntry(record({ id: 'legacy', endedAtMin: 1, mode: 'online', viewerIndex: null }));
    expect(entry.opponentNames).toEqual(['Joueur', 'IA 1']);
    expect(entry.cardsLeft).toBeNull();
    expect(entry.outcome).toBe('unknown');
  });
});

describe('getLocalFilterOptions', () => {
  it('returns the opponent counts and difficulties present in local games', () => {
    const options = getLocalFilterOptions(
      [
        record({ id: 'a', endedAtMin: 1, playerCount: 4, aiDifficulty: 'hard' }),
        record({ id: 'b', endedAtMin: 2, playerCount: 2, aiDifficulty: 'easy' }),
        record({ id: 'c', endedAtMin: 3, playerCount: 2 }),
        record({ id: 'd', endedAtMin: 4, playerCount: 3, mode: 'online' }),
      ],
      AI_DIFFICULTIES,
    );
    expect(options).toEqual({ opponentCounts: [1, 3], aiDifficulties: ['easy', 'hard'] });
  });
});
