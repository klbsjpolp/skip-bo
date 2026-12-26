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

  // iPad and iPhone browsers draw text under a CSS `zoom` at the wrong size, and
  // Chromium does not show it: so check that none is, and that the cards scaled
  // down by a transform instead still fill their pile's box. Metro sets its own
  // card `transform-origin`.
  for (const theme of ['theme-neon', 'theme-metro'] as const) {
    test(`@desktop compact seats keep their text out of the zoom in ${theme}`, async ({ page }) => {
      await gotoFixture(page, 'ai-turn-4p', theme);

      const { zoomedTexts, misplacedCards, cardCount } = await page.evaluate(() => {
        const zoomOf = (element: Element) => (element as Element & { currentCSSZoom: number }).currentCSSZoom;
        const texts = [...document.querySelectorAll('.seat-summary *')].filter((element) =>
          [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
        );
        const cards = [...document.querySelectorAll('.seat-summary :is(.stock-pile, .discard-pile-stack) > .card')];
        return {
          zoomedTexts: texts
            .filter((element) => Math.abs(zoomOf(element) - 1) > 0.01)
            .map((element) => element.textContent),
          misplacedCards: cards.filter((card) => {
            const box = card.getBoundingClientRect();
            const pile = card.parentElement!.getBoundingClientRect();
            return (['left', 'top', 'right', 'bottom'] as const).some((side) => Math.abs(box[side] - pile[side]) > 1.5);
          }).length,
          cardCount: cards.length,
        };
      });
      expect(cardCount).toBeGreaterThan(0);
      expect(zoomedTexts).toEqual([]);
      expect(misplacedCards).toBe(0);
    });
  }

  test('@desktop the seats keep one size when they wrap to a second row', async ({ page }) => {
    // An iPad in landscape: two columns, the third seat alone on its row.
    await page.setViewportSize({ width: 1180, height: 820 });
    await gotoFixture(page, 'ai-turn-4p', 'theme-azulejos');

    const boxes = await page
      .getByTestId('seat-summary')
      .evaluateAll((seats) => seats.map((seat) => seat.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes[1].top).toBeCloseTo(boxes[0].top, 0);
    expect(boxes[2].top).toBeGreaterThan(boxes[0].top);
    for (const box of boxes) {
      expect(box.width).toBeCloseTo(boxes[0].width, 0);
      expect(box.height).toBeCloseTo(boxes[0].height, 0);
    }
  });

  for (const viewport of ['@desktop', '@mobile'] as const) {
    test(`${viewport} the opponents can be drawn at full card size, and stay so after a reload`, async ({ page }) => {
      await gotoFixture(page, 'ai-turn-4p', 'theme-azulejos');

      const cardWidth = (scope: string) =>
        page
          .locator(`${scope} .stock-pile`)
          .first()
          .evaluate((pile) => pile.getBoundingClientRect().width);
      const localWidth = await cardWidth('[data-testid="local-player-area"]');
      expect(await cardWidth('[data-testid="seat-summary"]')).toBeLessThan(localWidth * 0.7);

      await page.getByTestId('opponent-size-toggle').click();
      const opponents = '[data-testid="opponent-player-area"]';
      await expect(page.locator(opponents)).toHaveCount(3);
      expect(await cardWidth(opponents)).toBeCloseTo(localWidth, 0);

      // Same layout as the local area, and no pile runs under the next one.
      const layout = await page.evaluate(() => {
        const box = (element: Element) => element.getBoundingClientRect();
        const areas = [...document.querySelectorAll('[data-testid="opponent-player-area"]')];
        const local = document.querySelector('[data-testid="local-player-area"]')!;
        // From the edge the piles sit against: left once they wrap under the hand.
        const wraps = box(local.querySelector('.discard-piles')!).top > box(local.querySelector('.hand-area')!).bottom;
        const inset = (area: Element) => {
          const piles = box(area.querySelector('.discard-piles')!);
          return wraps ? piles.left - box(area).left : box(area).right - piles.right;
        };
        return {
          local: inset(local),
          remote: areas.map(inset),
          clearances: areas.map((area, index) => {
            const next = areas[index + 1] ?? document.querySelector('.center-area')!;
            const bottoms = [...area.querySelectorAll('.discard-pile-stack')].map((pile) => box(pile).bottom);
            return box(next).top - Math.max(...bottoms);
          }),
        };
      });
      for (const inset of layout.remote) expect(inset).toBeCloseTo(layout.local, 0);
      for (const clearance of layout.clearances) expect(clearance).toBeGreaterThan(0);
      await expectNoHorizontalOverflow(page);

      await page.reload();
      await expect(page.getByTestId('game-board')).toHaveAttribute('data-opponent-size', 'large');
    });
  }

  // The smallest screens that default to large opponents, in the tallest theme
  // of each: the whole table must fit. One pixel less is small.
  for (const { fixture, width, height, theme } of [
    { fixture: 'ready-human-3p', width: 680, height: 640, theme: 'theme-glass' },
    { fixture: 'ready-human-3p', width: 1024, height: 900, theme: 'theme-memphis' },
    { fixture: 'ai-turn-4p', width: 680, height: 750, theme: 'theme-glass' },
    { fixture: 'ai-turn-4p', width: 1024, height: 1070, theme: 'theme-memphis' },
  ] as const) {
    test(`@desktop ${fixture} defaults to large opponents from ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await gotoFixture(page, fixture, theme);

      const board = page.getByTestId('game-board');
      await expect(board).toHaveAttribute('data-opponent-size', 'large');
      await expectFitsTheViewport(page);

      await page.setViewportSize({ width, height: height - 1 });
      await expect(board).toHaveAttribute('data-opponent-size', 'small');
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
