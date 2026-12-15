import { beforeEach, describe, expect, it } from 'vitest';
import { migrateLegacyThemeValue } from '../themeMigration';

describe('migrateLegacyThemeValue', () => {
  beforeEach(() => {
    window.localStorage.clear();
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
