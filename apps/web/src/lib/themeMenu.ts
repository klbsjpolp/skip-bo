import type { Theme, ThemeDetail, ThemeStatus } from '@skipbo/game-core';
import { themes } from '@skipbo/game-core';

/**
 * Themes listed at the top level of the picker; every other theme sits in the
 * "Autres" section, which expands in place. Picked from Sentry's per-theme play time (`theme.active`
 * spans, 90 days to 2026-12-03): these five hold almost all of it. Vitrail
 * (`theme-glass`), Néon (`theme-neon`) and Rétro (`theme-retro`) are featured
 * on top of them, by product choice, since their redesigns as stained glass,
 * as a neon sign and as a 1970s kitchen. Picado (`theme-picado`) is too, since
 * its `NEW` badge was removed.
 * A theme badged `NEW` is also promoted, so a fresh theme is seen before it
 * has usage.
 */
export const FEATURED_THEMES: ReadonlySet<Theme> = new Set<Theme>([
  'theme-glass',
  'theme-metro',
  'theme-f1',
  'theme-rummy',
  'theme-minecraft',
  'theme-midnight',
  'theme-neon',
  'theme-retro',
  'theme-picado',
]);

/** Splits `list` into the picker's top level and its "Autres" section, keeping registry order. */
export function splitThemesForMenu<T extends { value: Theme; status: ThemeStatus }>(
  list: readonly T[],
): { featured: T[]; others: T[] } {
  const featured: T[] = [];
  const others: T[] = [];
  for (const theme of list) {
    (FEATURED_THEMES.has(theme.value) || theme.status === 'NEW' ? featured : others).push(theme);
  }
  return { featured, others };
}

/** The app's default theme, as `Root.tsx` passes it to `ThemeProvider`. */
const DEFAULT_THEME: Theme = 'theme-rummy';

/**
 * The registry entry the picker shows as active. An unknown or unset theme falls
 * back to the default theme, not to the registry's first entry: the registry's
 * order is only the picker's display order.
 */
export function resolveActiveTheme(theme: string | undefined): ThemeDetail {
  let fallback: ThemeDetail = themes[0];
  for (const detail of themes) {
    if (detail.value === theme) return detail;
    if (detail.value === DEFAULT_THEME) fallback = detail;
  }
  return fallback;
}
