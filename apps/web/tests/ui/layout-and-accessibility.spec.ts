import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { themes, type Theme } from '@skipbo/game-core';
import {
  expectScreenshotIfBaselineExists,
  expectNoHorizontalOverflow,
  expectThemeClass,
  gotoFixture,
  representativeThemes,
} from './helpers.ts';

test.describe('Layout and interaction coverage', () => {
  test('@desktop retreat-filled fixture keeps center order and retreat counter', async ({ page }) => {
    await gotoFixture(page, 'retreat-filled', 'theme-azulejos');

    await expect(page.getByTestId('retreat-pile-title')).toHaveText('Retrait (5)');
    await expect(page.getByTestId('retreat-pile').locator('.card')).toHaveCount(3);

    const [deckBox, buildBox, retreatBox] = await Promise.all([
      page.getByTestId('center-deck-section').boundingBox(),
      page.getByTestId('center-build-section').boundingBox(),
      page.getByTestId('center-retreat-section').boundingBox(),
    ]);

    expect(deckBox).not.toBeNull();
    expect(buildBox).not.toBeNull();
    expect(retreatBox).not.toBeNull();
    expect(deckBox!.x).toBeLessThan(buildBox!.x);
    expect(buildBox!.x).toBeLessThan(retreatBox!.x);
  });

  test('@desktop theme switcher updates and persists the selected theme', async ({ page }, testInfo) => {
    await gotoFixture(page, 'ready-human', 'theme-azulejos');
    await expect(page.getByTestId('app-version')).toHaveText(/^Version v\d+\.\d+\.\d+/);

    await page.getByTestId('theme-switcher-trigger').click();
    await expect(page.getByTestId('theme-switcher-content')).toBeVisible();
    await expectScreenshotIfBaselineExists(
      page.getByTestId('theme-switcher-content'),
      testInfo,
      'theme-switcher-open.png',
      {
        animations: 'disabled',
      },
    );

    // Azulejos is badged NEW, so it sits at the top level and
    // "Autres" starts collapsed: expand it to reach Retro-space.
    await expect(page.getByTestId('theme-switcher-others-content')).toBeHidden();
    await page.getByTestId('theme-switcher-others').click();
    await expect(page.getByTestId('theme-switcher-others-content')).toBeVisible();
    await page.getByTestId('theme-option-theme-retro-space').click();
    await expectThemeClass(page, 'theme-retro-space');

    await page.reload();
    await expect(page.getByTestId('app-main')).toBeVisible();
    await expectThemeClass(page, 'theme-retro-space');
  });

  test('@desktop random theme button picks a different theme and persists it', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-azulejos');
    await expectThemeClass(page, 'theme-azulejos');

    const availableThemes = themes.map(({ value }) => value as Theme);

    await page.getByTestId('theme-randomizer-button').click();
    await page.waitForFunction(
      ({ themeValues, previousTheme }) =>
        themeValues.some((value) => document.documentElement.classList.contains(value) && value !== previousTheme),
      { themeValues: availableThemes, previousTheme: 'theme-azulejos' satisfies Theme },
    );

    const selectedTheme = await page.evaluate(
      (themeValues) => themeValues.find((value) => document.documentElement.classList.contains(value)) ?? null,
      availableThemes,
    );

    expect(selectedTheme).not.toBeNull();
    expect(selectedTheme).not.toBe('theme-azulejos');
    await expectThemeClass(page, selectedTheme as Theme);

    await page.reload();
    await expect(page.getByTestId('app-main')).toBeVisible();
    await expectThemeClass(page, selectedTheme as Theme);
  });

  test('@desktop theme-retro deck card back keeps its tile background', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-retro');
    await expectThemeClass(page, 'theme-retro');

    const deckBack = page.getByTestId('center-deck-section').locator('.deck .back');
    await expect(deckBack).toBeVisible();

    const { backgroundImage, backgroundColor } = await deckBack.evaluate((element) => {
      const style = getComputedStyle(element);
      return { backgroundImage: style.backgroundImage, backgroundColor: style.backgroundColor };
    });

    // The gold series tile (textures/retro-tile.svg; Vite may inline it as a data URI).
    expect(backgroundImage).toContain('url(');
    expect(backgroundColor).toBe('rgb(233, 180, 76)');
  });

  for (const theme of representativeThemes) {
    test(`@desktop ${theme} selected-hand state shows selection and drop affordances`, async ({ page }, testInfo) => {
      await gotoFixture(page, 'selected-hand', theme);
      await expectThemeClass(page, theme);
      await expect(page.locator('.card.selected')).toHaveCount(1);
      await expect(page.locator('.build-pile.can-drop')).toHaveCount(3);
      await expect(page.locator('.discard-pile-stack.can-drop')).toHaveCount(4);

      await expectScreenshotIfBaselineExists(page.getByTestId('game-board'), testInfo, `${theme}-selected-hand.png`, {
        animations: 'disabled',
      });
    });

    test(`@desktop ${theme} ai-turn state stays stable`, async ({ page }, testInfo) => {
      await gotoFixture(page, 'ai-turn', theme);
      await expectThemeClass(page, theme);
      await expect(page.getByTestId('opponent-player-area')).toHaveAttribute('data-player-state', 'active');
      await expect(page.getByTestId('local-player-area')).toHaveAttribute('data-player-state', 'idle');

      await expectScreenshotIfBaselineExists(page.getByTestId('game-board'), testInfo, `${theme}-ai-turn.png`, {
        animations: 'disabled',
      });
    });

    test(`@desktop ${theme} victory-human state stays readable`, async ({ page }, testInfo) => {
      await gotoFixture(page, 'victory-human', theme);
      await expectThemeClass(page, theme);
      await expect(page.getByTestId('local-player-area')).toHaveAttribute('data-player-state', 'winner');
      await expect(page.getByTestId('victory-effects')).toBeVisible();

      await expectScreenshotIfBaselineExists(page.getByTestId('game-board'), testInfo, `${theme}-victory-human.png`, {
        animations: 'disabled',
      });
    });

    test(`@mobile ${theme} mobile layout avoids horizontal overflow`, async ({ page }) => {
      await gotoFixture(page, 'ready-human', theme);
      await expectThemeClass(page, theme);
      await expectNoHorizontalOverflow(page);
    });

    test(`@mobile ${theme} selected-hand mobile layout stays readable`, async ({ page }, testInfo) => {
      await gotoFixture(page, 'selected-hand', theme);
      await expectThemeClass(page, theme);
      await expect(page.locator('.card.selected')).toHaveCount(1);
      await expect(page.locator('.build-pile.can-drop').first()).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await expectScreenshotIfBaselineExists(
        page.getByTestId('game-board'),
        testInfo,
        `${theme}-selected-hand-mobile.png`,
        { animations: 'disabled' },
      );
    });

    test(`@mobile ${theme} ai-turn mobile layout stays readable`, async ({ page }, testInfo) => {
      await gotoFixture(page, 'ai-turn', theme);
      await expectThemeClass(page, theme);
      await expect(page.getByTestId('opponent-player-area')).toHaveAttribute('data-player-state', 'active');
      await expectNoHorizontalOverflow(page);

      await expectScreenshotIfBaselineExists(page.getByTestId('game-board'), testInfo, `${theme}-ai-turn-mobile.png`, {
        animations: 'disabled',
      });
    });
  }

  // Regression: the discard-pile-stack reserved 20px per stacked card via an
  // inline height, but the actual per-card offset is `--stack-diff` (16px on
  // mobile, 20px on desktop). On mobile that left empty space below the top
  // card, which the drop-indicator dashed border honored — making the border
  // visibly taller than the visible stack. Assert the container hugs the
  // bottom of the top card so the dashed border can't grow past the stack.
  for (const viewport of ['@desktop', '@mobile'] as const) {
    test(`${viewport} discard-pile-stack height matches its top card`, async ({ page }) => {
      await gotoFixture(page, 'selected-hand', 'theme-azulejos');

      const measurements = await page
        .locator('[data-testid="local-player-area"] .discard-pile-stack')
        .evaluateAll((stacks) =>
          stacks.map((stack) => {
            const cards = stack.querySelectorAll<HTMLElement>('.card:not(.empty-card)');
            if (cards.length === 0) {
              return { cardCount: 0, gap: 0 };
            }
            const stackRect = stack.getBoundingClientRect();
            const topCardRect = cards[cards.length - 1].getBoundingClientRect();
            return {
              cardCount: cards.length,
              gap: Math.round(stackRect.bottom - topCardRect.bottom),
            };
          }),
        );

      const stacked = measurements.filter((m) => m.cardCount > 1);
      expect(stacked.length).toBeGreaterThan(0);
      for (const m of stacked) {
        expect(m.gap, `stack with ${m.cardCount} cards should not reserve extra space below the top card`).toBe(0);
      }
    });
  }

  test('@mobile retreat-filled fixture avoids horizontal overflow', async ({ page }) => {
    await gotoFixture(page, 'retreat-filled', 'theme-azulejos');
    await expectNoHorizontalOverflow(page);
  });

  test('@mobile theme switcher opens and persists', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-azulejos');

    await page.getByTestId('theme-switcher-trigger').tap();
    await expect(page.getByTestId('theme-switcher-content')).toBeVisible();
    // Azulejos is at the top level, so "Autres" starts collapsed.
    await page.getByTestId('theme-switcher-others').tap();
    await expect(page.getByTestId('theme-switcher-others-content')).toBeVisible();
    await page.getByTestId('theme-option-theme-retro-space').tap();
    await expectThemeClass(page, 'theme-retro-space');

    await page.reload();
    await expect(page.getByTestId('app-main')).toBeVisible();
    await expectThemeClass(page, 'theme-retro-space');
  });

  test('@mobile selected-hand build pile responds to tap', async ({ page }) => {
    await gotoFixture(page, 'selected-hand', 'theme-azulejos');

    const droppableBuildPile = page.locator('.build-pile.can-drop').first();
    await expect(droppableBuildPile).toBeVisible();
    // Tap on a droppable build pile. Fixture handlers are no-ops, so we just
    // verify the element is hit-testable on mobile — no overlay covers it.
    await droppableBuildPile.tap();
  });
});

test.describe('Accessibility smoke', () => {
  const baseAxeBuilder = (page: Page) => new AxeBuilder({ page }).disableRules(['color-contrast']);

  const assertNoViolations = async (pageTheme: Theme, state: 'ready-human' | 'selected-hand', page: Page) => {
    await gotoFixture(page, state, pageTheme);
    const results = await baseAxeBuilder(page).analyze();
    expect(results.violations).toEqual([]);
  };

  test('@desktop ready-human fixture has no axe violations', async ({ page }) => {
    await assertNoViolations('theme-azulejos', 'ready-human', page);
  });

  test('@mobile ready-human fixture has no axe violations', async ({ page }) => {
    await assertNoViolations('theme-azulejos', 'ready-human', page);
  });

  test('@mobile selected-hand fixture has no axe violations', async ({ page }) => {
    await assertNoViolations('theme-retro-space', 'selected-hand', page);
  });

  test('@desktop theme switcher open state has no axe violations', async ({ page }) => {
    await gotoFixture(page, 'ready-human', 'theme-retro-space');
    await page.getByTestId('theme-switcher-trigger').click();
    // Retro-space is under "Autres", so the menu opens with that section expanded.
    await expect(page.getByTestId('theme-switcher-others-content')).toBeVisible();

    const results = await baseAxeBuilder(page)
      .include('[data-testid="theme-switcher-trigger"]')
      .include('[data-testid="theme-switcher-content"]')
      .include('[data-testid="theme-switcher-others-content"]')
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
