import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrateLegacyThemeValue } from '../themeMigration';

describe('migrateLegacyThemeValue', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rewrites a stored 'theme-bonbon' value to 'theme-memphis'", () => {
    window.localStorage.setItem('theme', 'theme-bonbon');
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBe('theme-memphis');
  });

  it("rewrites a stored 'theme-candy' value to 'theme-memphis'", () => {
    window.localStorage.setItem('theme', 'theme-candy');
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBe('theme-memphis');
  });

  it("rewrites a stored 'theme-paper' value to 'theme-azulejos'", () => {
    window.localStorage.setItem('theme', 'theme-paper');
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBe('theme-azulejos');
  });

  it("rewrites a stored 'theme-wool' value to 'theme-nordic'", () => {
    window.localStorage.setItem('theme', 'theme-wool');
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBe('theme-nordic');
  });

  it('drops a legacy value it cannot rewrite, so the default theme applies', () => {
    window.localStorage.setItem('theme', 'theme-wool');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBeNull();
  });

  it('leaves a non-legacy theme value untouched', () => {
    window.localStorage.setItem('theme', 'theme-midnight');
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBe('theme-midnight');
  });

  it('does nothing when no theme is stored', () => {
    migrateLegacyThemeValue();
    expect(window.localStorage.getItem('theme')).toBeNull();
  });
});
