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

function renderSwitcher(defaultTheme: string = 'theme-paper') {
  return render(
    <ThemeProvider attribute="class" defaultTheme={defaultTheme} themes={themes.map((t) => t.value)}>
      <ThemeSwitcher />
    </ThemeProvider>,
  );
}

// Radix menus open on keyboard/pointer events, not on a synthetic click.
function openMenu() {
  fireEvent.keyDown(screen.getByTestId('theme-switcher-trigger'), { key: 'Enter' });
}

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

    const cinemaOption = screen.getByTestId('theme-option-theme-cinema');
    expect(within(cinemaOption).queryByText('Amélioré')).toBeNull();
    expect(within(cinemaOption).queryByText('Nouveau')).toBeNull();
  });

  test('lists featured and NEW themes at the top level and expands the rest under Autres', () => {
    renderSwitcher('theme-metro');

    openMenu();
    const content = screen.getByTestId('theme-switcher-content');
    expect(within(content).getByTestId('theme-option-theme-metro')).toBeTruthy();
    expect(within(content).getByTestId('theme-option-theme-picado')).toBeTruthy();
    const othersToggle = screen.getByTestId('theme-switcher-others');
    expect(othersToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('theme-option-theme-neon')).toBeNull();

    fireEvent.click(othersToggle);
    expect(othersToggle.getAttribute('aria-expanded')).toBe('true');
    const others = screen.getByTestId('theme-switcher-others-content');
    expect(within(others).getByTestId('theme-option-theme-neon')).toBeTruthy();
    expect(within(others).queryByTestId('theme-option-theme-metro')).toBeNull();

    fireEvent.click(othersToggle);
    expect(screen.queryByTestId('theme-switcher-others-content')).toBeNull();
  });

  test('opens with Autres expanded when the active theme is one of them', () => {
    renderSwitcher('theme-paper');

    openMenu();
    expect(screen.getByTestId('theme-switcher-others').getAttribute('aria-expanded')).toBe('true');
    expect(
      within(screen.getByTestId('theme-switcher-others-content')).getByTestId('theme-option-theme-paper'),
    ).toBeTruthy();
  });

  test('reports a manual selection from the Autres section', () => {
    renderSwitcher();

    openMenu();
    fireEvent.click(screen.getByTestId('theme-option-theme-neon'));

    expect(trackSelection).toHaveBeenCalledWith({
      theme: 'theme-neon',
      previousTheme: 'theme-paper',
      source: 'manual',
    });
  });

  test('reports a random selection that differs from the active theme', () => {
    renderSwitcher();

    fireEvent.click(screen.getByTestId('theme-randomizer-button'));

    expect(trackSelection).toHaveBeenCalledTimes(1);
    const call = trackSelection.mock.calls[0][0];
    expect(call.source).toBe('random');
    expect(call.previousTheme).toBe('theme-paper');
    expect(call.theme).not.toBe('theme-paper');
  });
});
