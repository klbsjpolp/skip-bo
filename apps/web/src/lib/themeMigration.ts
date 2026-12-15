// next-themes default storageKey. Update if ThemeProvider sets a custom one.
const THEME_STORAGE_KEY = 'theme';

const LEGACY_THEME_REMAPS: Record<string, string> = {
  'theme-bonbon': 'theme-memphis',
  // Bonbon was redesigned as Memphis; its value was renamed with it.
  'theme-candy': 'theme-memphis',
  // Papier was redesigned as Azulejos and its key renamed with it.
  'theme-paper': 'theme-azulejos',
  // Laine became the Nordic theme.
  'theme-wool': 'theme-nordic',
};

export function migrateLegacyThemeValue(): void {
  if (typeof window === 'undefined') return;
  try {
    const current = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (current && current in LEGACY_THEME_REMAPS) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, LEGACY_THEME_REMAPS[current]);
      } catch {
        // The new value did not fit (quota): drop the legacy one, which no
        // longer has a stylesheet, so next-themes falls back to the default.
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      }
    }
  } catch {
    // Private mode, quota, or no localStorage — fall through to default.
  }
}
