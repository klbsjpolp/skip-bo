import { describe, expect, it } from 'vitest';

import {
  EMPTY_VALUE,
  formatAverage,
  formatClock,
  formatGameDate,
  formatMode,
  formatOpponentCount,
  formatOpponents,
  formatOptionalClock,
  formatOutcome,
  formatPercent,
  formatTime,
} from '../gameStatsFormat';

// Intl output uses (narrow) no-break spaces in French; normalise them.
const plain = (value: string) => value.replace(/\p{Zs}/gu, ' ');

describe('gameStatsFormat', () => {
  it('formats durations as a clock', () => {
    expect(formatClock(510_000)).toBe('8 min 30 s');
    expect(formatClock(45_400)).toBe('45 s');
    expect(formatClock(-5)).toBe('0 s');
    expect(formatOptionalClock(null)).toBe(EMPTY_VALUE);
    expect(formatOptionalClock(61_000)).toBe('1 min 01 s');
  });

  it('formats dates and times, passing an invalid instant through', () => {
    expect(formatTime('nope')).toBe('nope');
    expect(formatGameDate('nope')).toBe('nope');
    expect(formatGameDate('2026-06-25T14:03:00.000Z')).toMatch(/2026/);
    expect(formatTime('2026-06-25T14:03:00.000Z')).toMatch(/\d{2}:\d{2}/);
  });

  it('formats rates and averages the French way', () => {
    expect(plain(formatPercent(2 / 3))).toBe('67 %');
    expect(formatPercent(null)).toBe(EMPTY_VALUE);
    expect(formatAverage(12.25)).toBe('12,3');
    expect(formatAverage(null)).toBe(EMPTY_VALUE);
  });

  it('names modes and opponents', () => {
    expect(formatMode('local')).toBe('Local');
    expect(formatMode('online')).toBe('En ligne');
    expect(formatOpponentCount(1)).toBe('1 adversaire');
    expect(formatOpponentCount(3)).toBe('3 adversaires');

    expect(
      formatOpponents({ mode: 'local', humanCount: 1, opponentCount: 2, opponentNames: [], aiDifficulty: 'easy' }),
    ).toBe('2 IA · Facile');
    expect(
      formatOpponents({ mode: 'local', humanCount: 1, opponentCount: 1, opponentNames: [], aiDifficulty: null }),
    ).toBe('1 IA');
    expect(
      formatOpponents({
        mode: 'online',
        humanCount: 3,
        opponentCount: 2,
        opponentNames: ['Bob', 'Carol'],
        aiDifficulty: null,
      }),
    ).toBe('Bob, Carol');
    expect(
      formatOpponents({ mode: 'online', humanCount: 3, opponentCount: 2, opponentNames: [], aiDifficulty: null }),
    ).toBe('2 adversaires');
  });

  it('names every player of a local game shared by several humans', () => {
    const shared = { mode: 'local' as const, humanCount: 2, opponentCount: 2 };
    const opponentNames = ['Joueur 1', 'Joueur 2', 'IA'];
    expect(formatOpponents({ ...shared, opponentNames, aiDifficulty: 'hard' })).toBe(
      'Joueur 1, Joueur 2, IA · Difficile',
    );
  });

  it('names outcomes, falling back to the winner when the viewer is unknown', () => {
    expect(formatOutcome('win', 'Alice')).toBe('Victoire');
    expect(formatOutcome('loss', 'Alice')).toBe('Défaite');
    expect(formatOutcome('unknown', 'Alice')).toBe('Gagnant : Alice');
    expect(formatOutcome('unknown', null)).toBe(EMPTY_VALUE);
  });
});
