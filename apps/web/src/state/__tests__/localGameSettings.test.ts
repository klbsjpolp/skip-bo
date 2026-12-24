import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  DEFAULT_LOCAL_GAME_SETTINGS,
  LOCAL_GAME_SETTINGS_STORAGE_KEY,
  loadLocalGameSettings,
  saveLocalGameSettings,
  setOpponentCount,
} from '@/state/localGameSettings';

describe('localGameSettings', () => {
  afterEach(() => {
    localStorage.clear();
  });

  test('defaults to one opponent at the default difficulty', () => {
    expect(loadLocalGameSettings()).toEqual(DEFAULT_LOCAL_GAME_SETTINGS);
  });

  test('round-trips saved settings', () => {
    saveLocalGameSettings({ opponentCount: 2, humanOpponentCount: 1, aiDifficulty: 'easy' });
    expect(loadLocalGameSettings()).toEqual({ opponentCount: 2, humanOpponentCount: 1, aiDifficulty: 'easy' });
  });

  test('falls back field by field on invalid stored values', () => {
    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify({ opponentCount: 7, aiDifficulty: 'easy' }));
    expect(loadLocalGameSettings()).toEqual({ opponentCount: 1, humanOpponentCount: 0, aiDifficulty: 'easy' });

    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify({ opponentCount: 2, aiDifficulty: 'brutal' }));
    expect(loadLocalGameSettings()).toEqual({
      opponentCount: 2,
      humanOpponentCount: 0,
      aiDifficulty: DEFAULT_LOCAL_GAME_SETTINGS.aiDifficulty,
    });
  });

  test.each([
    [0, 0],
    [3, 1],
  ])('falls back to one AI when %i AIs and %i humans cannot be dealt', (opponentCount, humanOpponentCount) => {
    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify({ opponentCount, humanOpponentCount }));
    expect(loadLocalGameSettings()).toMatchObject({ opponentCount: 1, humanOpponentCount: 0 });
  });

  test('setOpponentCount keeps between one and three opponents', () => {
    const base = DEFAULT_LOCAL_GAME_SETTINGS;
    expect(setOpponentCount(base, 'opponentCount', 0)).toMatchObject({ opponentCount: 0, humanOpponentCount: 1 });
    expect(setOpponentCount(base, 'humanOpponentCount', 2)).toMatchObject({ opponentCount: 1, humanOpponentCount: 2 });
    expect(setOpponentCount(base, 'humanOpponentCount', 3)).toMatchObject({ opponentCount: 0, humanOpponentCount: 3 });
  });

  test('ignores unparsable storage', () => {
    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, '{nope');
    expect(loadLocalGameSettings()).toEqual(DEFAULT_LOCAL_GAME_SETTINGS);
  });

  test('falls back to the defaults when storage throws on read', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadLocalGameSettings()).toEqual(DEFAULT_LOCAL_GAME_SETTINGS);
    spy.mockRestore();
  });
});
