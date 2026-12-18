import { existsSync, readFileSync } from 'node:fs';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

import type { Theme } from '@skipbo/game-core';
import type { UiFixtureName } from '../../src/testing/uiFixtures.ts';

const stableScreenshotCss = readFileSync(new URL('./stable-screenshot.css', import.meta.url), 'utf8');

const cardTokens = ['--background', '--foreground', '--selected-border-color', '--card-g1'] as const;

export const representativeThemes: Theme[] = ['theme-azulejos', 'theme-midnight', 'theme-glass', 'theme-retro-space'];

interface GotoAppOptions {
  theme?: Theme;
  runtimeConfig?: Record<string, unknown>;
}

export const gotoApp = async (page: Page, { theme = 'theme-azulejos', runtimeConfig }: GotoAppOptions = {}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((activeTheme) => {
    window.localStorage.setItem('theme', activeTheme);
  }, theme);

  if (runtimeConfig) {
    await page.route('**/runtime-config.json', async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(runtimeConfig),
      });
    });
  }

  await page.goto('/');
  await page.addStyleTag({ content: stableScreenshotCss });
  await expect(page.getByTestId('app-main')).toBeVisible();
};

export const gotoFixture = async (
  page: Page,
  fixture: UiFixtureName,
  theme: Theme,
  extraQuery: Record<string, string> = {},
) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ activeTheme, stockSize }) => {
      if (!window.localStorage.getItem('theme')) {
        window.localStorage.setItem('theme', activeTheme);
      }

      if (!window.localStorage.getItem('skipbo_stock_size')) {
        window.localStorage.setItem('skipbo_stock_size', String(stockSize));
      }
    },
    { activeTheme: theme, stockSize: 30 },
  );

  const params = new URLSearchParams({ fixture, ...extraQuery });
  await page.goto(`/?${params.toString()}`);
  await page.addStyleTag({ content: stableScreenshotCss });
  await waitForStableUi(page, fixture);
};

export const waitForStableUi = async (page: Page, fixture: UiFixtureName) => {
  await expect(page.getByTestId('app-main')).toHaveAttribute('data-ui-fixture', fixture);
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('game-message')).toBeVisible();
  await page.waitForFunction(() => document.querySelectorAll('.animated-card').length === 0);
  await page.evaluate(async () => {
    if ('fonts' in document) {
      await document.fonts.ready;
    }
    // A web font that just swapped in has already relaid out its text, but
    // ResizeObserver-driven fixes (GameStatusMessage's fit-to-width scale) only
    // run in the next rendering update, after layout and before paint. Until
    // then a forced layout from a test sees the unfitted state, and nothing
    // orders `fonts.ready` after that update. A rAF callback runs *before* its
    // frame's observers, so wait for the second one: by then a whole rendering
    // update, observers included, has completed.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  });
};

export const expectThemeClass = async (page: Page, theme: Theme) => {
  await expect(page.locator('html')).toHaveClass(new RegExp(`(^|\\s)${theme}(\\s|$)`));
};

export const readCardTokens = async (page: Page) =>
  page.evaluate((tokens) => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(tokens.map((token) => [token, styles.getPropertyValue(token).trim()]));
  }, cardTokens);

/**
 * Thickness, in px, of a card turning over in flight: `[from the lg breakpoint, below it]`.
 * These are product decisions, restated here on purpose — the app reads the
 * token and so would agree with any value a theme happened to ship.
 */
const DEFAULT_CARD_THICKNESS = [3, 2] as const;
const cardThicknessOverrides: Partial<Record<Theme, readonly [number, number]>> = {
  // Chunky materials: a laminated tile, a block, a brass plate, a felted square.
  'theme-memphis': [4, 3],
  'theme-minecraft': [4, 3],
  'theme-nordic': [4, 3],
  'theme-steampunk': [4, 3],
  // A glazed ceramic tile.
  'theme-azulejos': [4, 3],
  // A sheet of paper and a flat tile.
  'theme-metro': [2, 2],
  'theme-origami': [2, 2],
};
/** Tailwind's `lg` breakpoint (64rem), where the card grows from 46px to 70px. */
export const LG_BREAKPOINT_PX = 1024;

export const expectedCardThickness = (theme: Theme, viewportWidth: number) => {
  const [large, small] = cardThicknessOverrides[theme] ?? DEFAULT_CARD_THICKNESS;
  return viewportWidth >= LG_BREAKPOINT_PX ? large : small;
};

/**
 * The side of a card turning over in flight, per theme: the colour its
 * `--card-edge-color` paints, as a canvas draws it in sRGB. Product decisions
 * too, restated for the same reason as the thickness: a check that the colour
 * is merely opaque passes any opaque colour a theme happens to ship. A theme
 * that changes its edge colour changes it here too; a new theme adds its own.
 */
const expectedCardEdgeColor: Record<Theme, string> = {
  'theme-cinema': '#aa9d77',
  'theme-f1': '#c1c3c5',
  'theme-glass': '#9a958a',
  'theme-memphis': '#1d1a2b',
  'theme-metro': '#d9d9d9',
  'theme-midnight': '#b98a4f',
  'theme-minecraft': '#f2f2f2',
  'theme-neon': '#8d939b',
  'theme-noel': '#e3d3b0',
  'theme-nordic': '#cdb48c',
  'theme-origami': '#be6e84',
  'theme-azulejos': '#c98e66',
  'theme-picado': '#c9a15a',
  'theme-rainbow': '#8d88dc',
  'theme-retro': '#6b3d22',
  'theme-retro-space': '#8d98a1',
  'theme-rummy': '#dadde0',
  'theme-steampunk': '#9a7237',
};

/**
 * The two tokens that give a card turning over in flight its side (see
 * `AnimatedCard`). Nothing at rest uses them, so no screenshot would notice
 * if a theme lost one.
 */
export const expectCardSlabTokens = async (page: Page, theme: Theme) => {
  const slab = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--card-edge-color)';
    document.body.appendChild(probe);
    const edgeColor = getComputedStyle(probe).backgroundColor;
    probe.remove();
    // A canvas understands every colour syntax a `color-mix()` can compute to.
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = edgeColor;
    context.fillRect(0, 0, 1, 1);
    return {
      thickness: getComputedStyle(document.documentElement).getPropertyValue('--card-thickness').trim(),
      edgeColor,
      edgePixel: [...context.getImageData(0, 0, 1, 1).data],
    };
  });

  // Compared as text: the component reads this token with `parseFloat`, so it
  // has to be a plain px length — `calc(1px + 2px)` would read as NaN.
  const viewportWidth = page.viewportSize()?.width ?? 0;
  expect(slab.thickness, `${theme} --card-thickness at ${viewportWidth}px wide`).toBe(
    `${expectedCardThickness(theme, viewportWidth)}px`,
  );
  const [red, green, blue, alpha] = slab.edgePixel;
  // The side of the card is, for a frame, all there is to see of it.
  expect(alpha, `${theme} --card-edge-color (${slab.edgeColor}) must be opaque`).toBe(255);
  // And it is the colour decided for the theme, to a byte per channel: an
  // engine may round a mix computed in oklab or oklch a byte the other way.
  const expected = expectedCardEdgeColor[theme];
  expect(expected, `${theme} needs its edge colour in expectedCardEdgeColor (tests/ui/helpers.ts)`).toBeDefined();
  const painted = [red, green, blue];
  const offBy = painted.map((byte, channel) =>
    Math.abs(byte - parseInt(expected.slice(1 + 2 * channel, 3 + 2 * channel), 16)),
  );
  expect(
    Math.max(...offBy),
    `${theme} --card-edge-color paints #${painted.map((byte) => byte.toString(16).padStart(2, '0')).join('')} (${slab.edgeColor}), not ${expected}`,
  ).toBeLessThanOrEqual(1);
};

export const expectNoHorizontalOverflow = async (page: Page) => {
  const overflow = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          className: element.className,
          testId: element.dataset.testid ?? null,
          left: rect.left,
          right: rect.right,
          width: rect.width,
        };
      })
      .filter((item) => item.right > viewportWidth + 1 || item.left < -1);

    return {
      viewportWidth,
      offenders,
    };
  });

  expect(overflow.offenders).toEqual([]);
};

export const expectScreenshotIfBaselineExists = async (
  locator: Locator,
  testInfo: TestInfo,
  name: string,
  options?: { animations?: 'disabled' | 'allow' },
) => {
  const updateMode = testInfo.config.updateSnapshots;
  const allowGenerate = updateMode === 'all' || updateMode === 'missing';

  if (!allowGenerate && !existsSync(testInfo.snapshotPath(name))) {
    testInfo.annotations.push({
      type: 'baseline-missing',
      description: `Skipped screenshot assertion for ${name} because no committed baseline is present.`,
    });
    return;
  }

  await expect(locator).toHaveScreenshot(name, options);
};
