import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow, expectScreenshotIfBaselineExists, gotoApp, gotoFixture } from './helpers.ts';

/**
 * Tables of 3 and 4 seats: the human against 2 or 3 AIs. The fixtures check
 * the compact seat summaries' layout (a 4-seat table must fit a portrait
 * phone without scrolling); the live test plays a real 4-seat game until the
 * AI turns come back to the human.
 */

const expectFitsTheViewport = async (page: Page) => {
  const { scrollHeight, viewportHeight, localBottom } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    localBottom: document.querySelector('[data-testid="local-player-area"]')!.getBoundingClientRect().bottom,
  }));
  expect(localBottom, 'the local seat ends inside the viewport').toBeLessThanOrEqual(viewportHeight);
  expect(scrollHeight, 'the page does not scroll').toBeLessThanOrEqual(viewportHeight);
};

test.describe('Tables of 3 and 4 seats', () => {
  for (const viewport of ['@desktop', '@mobile'] as const) {
    test(`${viewport} ai-turn-4p shows a compact summary per AI seat and names the active one`, async ({
      page,
    }, testInfo) => {
      await gotoFixture(page, 'ai-turn-4p', 'theme-azulejos');

      const seats = page.getByTestId('seat-summary');
      await expect(seats).toHaveCount(3);
      await expect(page.getByTestId('seat-summary-name')).toHaveText(['IA 1', 'IA 2', 'IA 3']);
      await expect(page.locator('[data-testid="seat-summary"][data-player-state="active"]')).toHaveAttribute(
        'data-player-index',
        '2',
      );
      await expect(page.getByTestId('game-message')).toHaveText('Tour de IA 2');
      for (const seat of await seats.all()) {
        await expect(seat).toBeInViewport();
        await expect(seat.locator('.discard-pile-stack')).toHaveCount(4);
        await expect(seat.locator('.stock-pile .card:not(.empty-card)')).toBeVisible();
      }

      await expectNoHorizontalOverflow(page);
      await expectFitsTheViewport(page);
      await expectScreenshotIfBaselineExists(
        page.getByTestId('game-board'),
        testInfo,
        `ai-turn-4p-${viewport.slice(1)}.png`,
        {
          animations: 'disabled',
        },
      );
    });
  }

  test('@mobile ready-human-3p fits a portrait phone', async ({ page }) => {
    await gotoFixture(page, 'ready-human-3p', 'theme-retro');

    await expect(page.getByTestId('seat-summary')).toHaveCount(2);
    await expectNoHorizontalOverflow(page);
    await expectFitsTheViewport(page);
  });

  test('@desktop victory-ai-4p announces the winning AI seat', async ({ page }) => {
    await gotoFixture(page, 'victory-ai-4p', 'theme-azulejos');

    await expect(page.locator('[data-testid="seat-summary"][data-player-state="winner"]')).toHaveAttribute(
      'data-player-index',
      '3',
    );
    await expect(page.getByTestId('game-message')).toHaveText('La partie est gagnée par IA 3 !');
    await expect(page.getByTestId('victory-effects')).toBeVisible();
  });

  for (const viewport of ['@desktop', '@mobile'] as const) {
    test(`${viewport} a local game against 3 AIs plays every AI turn back to the human`, async ({ page }) => {
      test.setTimeout(120_000);
      await gotoApp(page);

      await page.getByTestId('new-game-trigger').click();
      await page.getByTestId('new-game-opponent-count-3').click();
      await page.getByTestId('new-game-start-local').click();
      await expect(page.getByTestId('new-game-dialog')).toBeHidden();

      await expect(page.getByTestId('seat-summary')).toHaveCount(3);
      const localArea = page.getByTestId('local-player-area');
      await expect(localArea).toHaveAttribute('data-player-state', 'active');

      // End the human turn: select a hand card, discard it.
      await localArea.locator('.hand-area [data-card-index="0"] .card').click();
      await localArea.locator('.discard-pile-stack[data-pile-index="0"]').click();

      // The turn goes around the table: IA 1, IA 2, IA 3, then back to the human.
      await expect(page.locator('[data-testid="seat-summary"][data-player-index="1"]')).toHaveAttribute(
        'data-player-state',
        'active',
      );
      await expect(localArea).toHaveAttribute('data-player-state', 'active', { timeout: 90_000 });
      await expect(page.getByTestId('game-message')).toContainText('Tour de IA 3 terminé');

      // Each AI seat discarded once to end its turn.
      for (const index of [1, 2, 3]) {
        await expect(
          page.locator(
            `[data-testid="seat-summary"][data-player-index="${index}"] .discard-pile-stack .card:not(.empty-card)`,
          ),
        ).not.toHaveCount(0);
      }
    });
  }
});
