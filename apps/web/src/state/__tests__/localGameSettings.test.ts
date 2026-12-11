import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  DEFAULT_LOCAL_GAME_SETTINGS,
  LOCAL_GAME_SETTINGS_STORAGE_KEY,
  loadLocalGameSettings,
  saveLocalGameSettings,
} from '@/state/localGameSettings';

describe('localGameSettings', () => {
  afterEach(() => {
    localStorage.clear();
  });

  test('defaults to one opponent at the default difficulty', () => {
    expect(loadLocalGameSettings()).toEqual(DEFAULT_LOCAL_GAME_SETTINGS);
  });

  test('round-trips saved settings', () => {
    saveLocalGameSettings({ opponentCount: 3, aiDifficulty: 'easy' });
    expect(loadLocalGameSettings()).toEqual({ opponentCount: 3, aiDifficulty: 'easy' });
  });

  test('falls back field by field on invalid stored values', () => {
    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify({ opponentCount: 7, aiDifficulty: 'easy' }));
    expect(loadLocalGameSettings()).toEqual({ opponentCount: 1, aiDifficulty: 'easy' });

    localStorage.setItem(LOCAL_GAME_SETTINGS_STORAGE_KEY, JSON.stringify({ opponentCount: 2, aiDifficulty: 'brutal' }));
    expect(loadLocalGameSettings()).toEqual({
      opponentCount: 2,
      aiDifficulty: DEFAULT_LOCAL_GAME_SETTINGS.aiDifficulty,
    });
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
