import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'next-themes';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { themes } from '@skipbo/game-core';
import { trackThemeSelection } from '@/monitoring/themeAnalytics';
import { ThemeSwitcher } from '../ThemeSwitcher';

vi.mock('@/monitoring/themeAnalytics', () => ({
  trackThemeSelection: vi.fn(),
}));

const trackSelection = vi.mocked(trackThemeSelection);

function renderSwitcher(defaultTheme: string = 'theme-azulejos') {
  return render(
    <ThemeProvider attribute="class" defaultTheme={defaultTheme} themes={themes.map((t) => t.value)}>
      <ThemeSwitcher />
    </ThemeProvider>,
  );
}

// Radix menus open on keyboard/pointer events, not on a synthetic click.
function openMenu() {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Thème' }), { key: 'Enter' });
}

// Queries go through roles and accessible names, so the tests also hold the
// accessible contract the old Select provided (a badge adds to the name).
const themeOption = (name: string) => screen.getByRole('menuitemradio', { name: new RegExp(`^${name}`) });
const queryThemeOption = (name: string) => screen.queryByRole('menuitemradio', { name: new RegExp(`^${name}`) });
const othersToggle = () => screen.getByRole('menuitem', { name: 'Autres' });
const othersGroup = () => screen.getByRole('group', { name: 'Autres thèmes' });

beforeEach(() => {
  // next-themes persists the active theme; reset so each test starts on the default.
  window.localStorage.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('ThemeSwitcher', () => {
  test('no longer flags the rummy, f1 or cinema themes', () => {
    renderSwitcher();

    openMenu();

    const rummyOption = screen.getByTestId('theme-option-theme-rummy');
    expect(within(rummyOption).queryByText('Nouveau')).toBeNull();

    const f1Option = screen.getByTestId('theme-option-theme-f1');
    expect(within(f1Option).queryByText('Nouveau')).toBeNull();

    // Cinéma sits under Autres, collapsed while the active theme is featured.
    fireEvent.click(othersToggle());
    const cinemaOption = screen.getByTestId('theme-option-theme-cinema');
    expect(within(cinemaOption).queryByText('Amélioré')).toBeNull();
    expect(within(cinemaOption).queryByText('Nouveau')).toBeNull();
  });

  test('lists featured and NEW themes at the top level and expands the rest under Autres', () => {
    renderSwitcher('theme-metro');

    openMenu();
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitemradio', { name: 'Metro' }).getAttribute('aria-checked')).toBe('true');
    expect(within(menu).getByRole('menuitemradio', { name: 'Azul Nouveau' })).toBeTruthy();
    expect(within(menu).getByRole('menuitemradio', { name: 'Minecraft Amélioré' })).toBeTruthy();
    // Featured without a badge: the exact names also check that none is left.
    for (const name of ['Minuit', 'Néon', 'Rétro', 'Vitrail', 'Picado']) {
      expect(within(menu).getByRole('menuitemradio', { name })).toBeTruthy();
    }
    expect(othersToggle().getAttribute('aria-expanded')).toBe('false');
    expect(queryThemeOption('Espace')).toBeNull();

    fireEvent.click(othersToggle());
    expect(othersToggle().getAttribute('aria-expanded')).toBe('true');
    expect(within(othersGroup()).getByRole('menuitemradio', { name: 'Espace' })).toBeTruthy();
    expect(within(othersGroup()).queryByRole('menuitemradio', { name: 'Metro' })).toBeNull();

    fireEvent.click(othersToggle());
    expect(screen.queryByRole('group', { name: 'Autres thèmes' })).toBeNull();
  });

  test('opens with Autres expanded when the active theme is one of them', () => {
    renderSwitcher('theme-retro-space');

    openMenu();
    expect(othersToggle().getAttribute('aria-expanded')).toBe('true');
    const space = within(othersGroup()).getByRole('menuitemradio', { name: 'Espace' });
    expect(space.getAttribute('aria-checked')).toBe('true');
  });

  test('reports a manual selection from the Autres section', () => {
    renderSwitcher();

    openMenu();
    fireEvent.click(themeOption('Néon'));

    expect(trackSelection).toHaveBeenCalledWith({
      theme: 'theme-neon',
      previousTheme: 'theme-azulejos',
      source: 'manual',
    });
  });

  test('reports a random selection that differs from the active theme', () => {
    renderSwitcher();

    fireEvent.click(screen.getByTestId('theme-randomizer-button'));

    expect(trackSelection).toHaveBeenCalledTimes(1);
    const call = trackSelection.mock.calls[0][0];
    expect(call.source).toBe('random');
    expect(call.previousTheme).toBe('theme-azulejos');
    expect(call.theme).not.toBe('theme-azulejos');
  });
});
