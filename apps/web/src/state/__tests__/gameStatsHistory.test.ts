import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendGameStatsRecord,
  clearGameStatsHistory,
  loadGameStatsHistory,
  normalizeGameStatsRecord,
} from '../gameStatsHistory';
import type { GameStatsRecord } from '@/monitoring/gameStats';

const STORAGE_KEY = 'skipbo_game_stats';

const record = (id: string): GameStatsRecord => ({
  id,
  schemaVersion: 1,
  appVersion: 'v1.0.0',
  mode: 'local',
  startedAt: new Date(0).toISOString(),
  endedAt: new Date(1000).toISOString(),
  durationMs: 1000,
  totalTurns: 4,
  playerCount: 2,
  stockSize: 10,
  winnerIndex: 0,
  winnerName: 'Alice',
  winnerIsAI: false,
  players: [
    {
      index: 0,
      name: 'Alice',
      isAI: false,
      startStock: 10,
      leftoverStock: 0,
      cardsCleared: 10,
      turns: 2,
      playTimeMs: 500,
      isWinner: true,
    },
    {
      index: 1,
      name: 'Bot',
      isAI: true,
      startStock: 10,
      leftoverStock: 5,
      cardsCleared: 5,
      turns: 2,
      playTimeMs: 500,
      isWinner: false,
    },
  ],
});

beforeEach(() => {
  localStorage.clear();
});

describe('gameStatsHistory', () => {
  it('round-trips appended records newest last', () => {
    appendGameStatsRecord(record('a'));
    appendGameStatsRecord(record('b'));

    const games = loadGameStatsHistory();
    expect(games.map((game) => game.id)).toEqual(['a', 'b']);
  });

  it('keeps one entry for a record appended twice (replayed by the host)', () => {
    appendGameStatsRecord(record('a'));
    appendGameStatsRecord(record('a'));

    expect(loadGameStatsHistory().map((game) => game.id)).toEqual(['a']);
  });

  it('caps the history at 100 records, keeping the most recent', () => {
    for (let i = 0; i < 105; i += 1) {
      appendGameStatsRecord(record(`g${i}`));
    }

    const games = loadGameStatsHistory();
    expect(games).toHaveLength(100);
    expect(games[0].id).toBe('g5');
    expect(games[99].id).toBe('g104');
  });

  it('returns an empty array and clears the key on corrupt JSON', () => {
    localStorage.setItem(STORAGE_KEY, '{not valid json');
    expect(loadGameStatsHistory()).toEqual([]);
  });

  it('discards an envelope with an unexpected schema version', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 999, games: [record('a')] }));
    expect(loadGameStatsHistory()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears the stored history', () => {
    appendGameStatsRecord(record('a'));
    clearGameStatsHistory();
    expect(loadGameStatsHistory()).toEqual([]);
  });

  it('upgrades a v1 local record: the human is player 0', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, games: [record('a')] }));
    const [game] = loadGameStatsHistory();
    expect(game.viewerIndex).toBe(0);
    // Played against the former single profile, which is now `hard`.
    expect(game.aiDifficulty).toBe('hard');
  });

  it('leaves the viewer of a v1 online record unknown', () => {
    const legacy = { ...record('a'), mode: 'online' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, games: [legacy] }));
    expect(loadGameStatsHistory()[0].viewerIndex).toBeNull();
  });

  it('keeps the v2 fields through a round trip', () => {
    const v2: GameStatsRecord = {
      ...record('a'),
      schemaVersion: 2,
      mode: 'online',
      viewerIndex: 1,
      players: record('a').players.map((player) => ({ ...player, seatIndex: player.index * 2 })),
    };
    appendGameStatsRecord(v2);
    appendGameStatsRecord({ ...record('b'), schemaVersion: 2, viewerIndex: 0, aiDifficulty: 'easy' });

    const [online, local] = loadGameStatsHistory();
    expect(online).toEqual(v2);
    expect(local.aiDifficulty).toBe('easy');
  });

  it('skips unusable records but keeps the valid ones', () => {
    const games = [
      record('ok'),
      null,
      'nope',
      { ...record('no-id'), id: 42 },
      { ...record('no-players'), players: [] },
      { ...record('bad-player'), players: [{ name: 'X' }] },
      { ...record('player-not-object'), players: [7] },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, games }));
    expect(loadGameStatsHistory().map((game) => game.id)).toEqual(['ok']);
  });
});

describe('normalizeGameStatsRecord', () => {
  it('fills optional fields with safe defaults', () => {
    const minimal = {
      id: 'm',
      startedAt: '2026-01-01T00:00:00.000Z',
      endedAt: '2026-01-01T00:05:00.000Z',
      totalTurns: 3,
      winnerIndex: 1,
      players: [
        { name: 'Joueur', isAI: false, leftoverStock: 4, turns: 2 },
        { name: 'IA', isAI: true, leftoverStock: 0, turns: 1, startStock: 5, seatIndex: -1 },
      ],
    };

    expect(normalizeGameStatsRecord(minimal)).toEqual({
      id: 'm',
      schemaVersion: 1,
      appVersion: '',
      mode: 'local',
      startedAt: '2026-01-01T00:00:00.000Z',
      endedAt: '2026-01-01T00:05:00.000Z',
      durationMs: 0,
      totalTurns: 3,
      playerCount: 2,
      stockSize: 4,
      winnerIndex: 1,
      winnerName: 'IA',
      winnerIsAI: true,
      viewerIndex: 0,
      aiDifficulty: 'hard',
      players: [
        {
          index: 0,
          name: 'Joueur',
          isAI: false,
          startStock: 4,
          leftoverStock: 4,
          cardsCleared: 0,
          turns: 2,
          playTimeMs: 0,
          isWinner: false,
        },
        {
          index: 1,
          name: 'IA',
          isAI: true,
          startStock: 5,
          leftoverStock: 0,
          cardsCleared: 5,
          turns: 1,
          playTimeMs: 0,
          isWinner: false,
        },
      ],
    });
  });

  it('drops an out-of-range winner or viewer and an unknown difficulty', () => {
    const normalized = normalizeGameStatsRecord({
      ...record('x'),
      winnerIndex: 9,
      viewerIndex: 9,
      aiDifficulty: 'impossible',
      durationMs: -10,
    });
    expect(normalized).toMatchObject({ winnerIndex: null, winnerName: null, winnerIsAI: null, viewerIndex: null });
    expect(normalized?.aiDifficulty).toBeUndefined();
    expect(normalized?.durationMs).toBe(0);
  });

  it('ignores a difficulty on an online record', () => {
    expect(normalizeGameStatsRecord({ ...record('x'), mode: 'online', aiDifficulty: 'easy' })?.aiDifficulty).toBe(
      undefined,
    );
  });
});
