import { describe, expect, test } from 'vitest';
import { themes } from '@skipbo/game-core';
import { FEATURED_THEMES, resolveActiveTheme, splitThemesForMenu } from '../themeMenu';

describe('splitThemesForMenu', () => {
  test('keeps every theme exactly once, in registry order', () => {
    const { featured, others } = splitThemesForMenu(themes);
    const valueOrder = themes.map((t) => t.value);
    const isInOrder = (list: typeof featured) =>
      list.every((t, i) => i === 0 || valueOrder.indexOf(list[i - 1].value) < valueOrder.indexOf(t.value));

    expect([...featured, ...others].map((t) => t.value).sort()).toEqual([...valueOrder].sort());
    expect(isInOrder(featured)).toBe(true);
    expect(isInOrder(others)).toBe(true);
  });

  test('features the listed themes and any theme badged NEW', () => {
    const { featured, others } = splitThemesForMenu([
      { value: 'theme-metro', label: 'Metro', icon: 'Building2', status: null },
      { value: 'theme-cinema', label: 'Cinéma', icon: 'Film', status: 'NEW' },
      { value: 'theme-nordic', label: 'Nordique', icon: 'Snowflake', status: 'UPDATED' },
    ]);

    expect(FEATURED_THEMES.has('theme-metro')).toBe(true);
    expect(FEATURED_THEMES.has('theme-cinema')).toBe(false);
    expect(featured.map((t) => t.value)).toEqual(['theme-metro', 'theme-cinema']);
    expect(others.map((t) => t.value)).toEqual(['theme-nordic']);
  });
});

describe('resolveActiveTheme', () => {
  test('returns the registry entry of a known theme', () => {
    expect(resolveActiveTheme('theme-noel').value).toBe('theme-noel');
    expect(resolveActiveTheme('theme-picado').value).toBe('theme-picado');
  });

  test('falls back to the default theme, not the first of the registry', () => {
    expect(themes[0].value).not.toBe('theme-rummy');
    expect(resolveActiveTheme(undefined).value).toBe('theme-rummy');
    expect(resolveActiveTheme('theme-unknown').value).toBe('theme-rummy');
  });
});
