import { useTheme } from 'next-themes';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ThemeDetail, ThemeStatus } from '@skipbo/game-core';
import { themes } from '@skipbo/game-core';
import { Button } from '@/components/ui/button';
import {
  Bird,
  Blocks,
  Building2,
  Church,
  ChevronDown,
  Cog,
  Ellipsis,
  Film,
  Flag,
  Flower2,
  Gift,
  Grid2x2,
  Lightbulb,
  Moon,
  Radio,
  Rainbow,
  Rocket,
  Shapes,
  Shuffle,
  Snowflake,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { trackThemeSelection } from '@/monitoring/themeAnalytics';
import { splitThemesForMenu } from '@/lib/themeMenu';

// Themes name their icon as a string, so the icons have to be resolved by name.
// This map does that resolution with named imports; a `import * as Lucide` +
// `Lucide[name]` lookup reads better but pulls all ~1750 icon modules into the
// bundle, since nothing static tells the bundler which ones are reachable.
// `Record<ThemeDetail['icon'], …>` makes an unmapped icon a compile error rather
// than a blank space in the picker.
const THEME_ICONS: Record<ThemeDetail['icon'], LucideIcon> = {
  Bird,
  Blocks,
  Building2,
  Church,
  Cog,
  Film,
  Flag,
  Flower2,
  Gift,
  Grid2x2,
  Lightbulb,
  Moon,
  Radio,
  Rainbow,
  Rocket,
  Shapes,
  Snowflake,
  Star,
};

const STATUS_BADGES: Record<NonNullable<ThemeStatus>, { label: string; className: string }> = {
  NEW: { label: 'Nouveau', className: 'bg-primary text-primary-foreground' },
  UPDATED: { label: 'Amélioré', className: 'bg-secondary text-secondary-foreground' },
};

const { featured: featuredThemes, others: otherThemes } = splitThemesForMenu(themes);
const otherThemeValues = new Set(otherThemes.map(({ value }) => value));

/** Picks a theme other than `current`, or `null` when none is available. */
function pickRandomTheme(current: ThemeDetail['value']): ThemeDetail['value'] | null {
  const available = themes.map(({ value }) => value).filter((value) => value !== current);
  if (available.length === 0) {
    return null;
  }
  return available[Math.floor(Math.random() * available.length)];
}

export function ThemeSwitcher() {
  const { setTheme, theme } = useTheme();
  // Falls back to Rummy, the app's default theme (`Root.tsx`), not to the first
  // theme of the registry, whose order is only the picker's display order.
  const activeTheme: ThemeDetail =
    themes.find(({ value }) => value === theme) ?? themes.find(({ value }) => value === 'theme-rummy') ?? themes[0];
  // "Autres" expands in place rather than as a flyout submenu: a flyout here
  // opens to the left (the picker sits at the right edge) and Radix closes it
  // whenever the pointer's last horizontal move was rightward, so a diagonal
  // reach for it usually failed. Opens pre-expanded when the active theme is
  // one of them, so its checkmark is visible.
  const [showOthers, setShowOthers] = useState(false);

  const getIcon = (iconName: ThemeDetail['icon']) => {
    const IconComponent = THEME_ICONS[iconName];
    return <IconComponent className="mr-2 w-4 h-4" />;
  };

  const setRandomTheme = () => {
    const randomTheme = pickRandomTheme(activeTheme.value);
    if (!randomTheme) {
      return;
    }
    trackThemeSelection({ theme: randomTheme, previousTheme: activeTheme.value, source: 'random' });
    setTheme(randomTheme);
  };

  const selectTheme = (value: string) => {
    trackThemeSelection({
      theme: value as ThemeDetail['value'],
      previousTheme: activeTheme.value,
      source: 'manual',
    });
    setTheme(value);
  };

  const renderOption = ({ value, label, icon, status }: ThemeDetail, nested = false) => (
    <DropdownMenuRadioItem
      key={value}
      value={value}
      data-testid={`theme-option-${value}`}
      className={nested ? 'pl-5' : undefined}
    >
      {getIcon(icon)}
      {label}
      {/* Separates label and badge in the accessible name ("Picado Nouveau");
          a whitespace-only node takes no room in the flex row. */}
      {status && ' '}
      {status && (
        <span
          className={`ml-2 rounded-full px-1.5 py-0.5 text-2xs font-bold uppercase leading-none ${STATUS_BADGES[status].className}`}
        >
          {STATUS_BADGES[status].label}
        </span>
      )}
    </DropdownMenuRadioItem>
  );

  return (
    <div className="relative flex items-center gap-0.5" data-testid="theme-switcher">
      <DropdownMenu
        onOpenChange={(open) => {
          if (open) setShowOthers(otherThemeValues.has(activeTheme.value));
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-9 w-auto gap-1 sm:w-36 items-center justify-between whitespace-nowrap rounded-md border border-input bg-input/75 px-3 py-2 text-sm text-input-foreground shadow-xs ring-offset-background focus:outline-hidden focus:ring-1 focus:ring-ring"
            data-testid="theme-switcher-trigger"
            aria-label="Thème"
          >
            <span className="flex items-center">
              {getIcon(activeTheme.icon)}
              {/* Icon only on phones: the toolbar also carries Indice and Historique. */}
              <span className="max-sm:sr-only">{activeTheme.label}</span>
            </span>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent data-testid="theme-switcher-content" align="start">
          <DropdownMenuRadioGroup value={activeTheme.value} onValueChange={selectTheme}>
            {featuredThemes.map((detail) => renderOption(detail))}
            {otherThemes.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="theme-switcher-others"
                  aria-expanded={showOthers}
                  onSelect={(event) => {
                    // Keep the menu open: this item only reveals the other themes.
                    event.preventDefault();
                    setShowOthers((shown) => !shown);
                  }}
                >
                  <Ellipsis className="mr-2 h-4 w-4" />
                  Autres
                  <ChevronDown
                    className={`absolute right-2 h-4 w-4 transition-transform ${showOthers ? 'rotate-180' : ''}`}
                  />
                </DropdownMenuItem>
                {showOthers && (
                  <div role="group" aria-label="Autres thèmes" data-testid="theme-switcher-others-content">
                    {otherThemes.map((detail) => renderOption(detail, true))}
                  </div>
                )}
              </>
            )}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        type="button"
        size="sm"
        onClick={setRandomTheme}
        aria-label="Thème aléatoire"
        title="Thème aléatoire"
        data-testid="theme-randomizer-button"
      >
        <Shuffle className="h-4 w-4" />
      </Button>
    </div>
  );
}
