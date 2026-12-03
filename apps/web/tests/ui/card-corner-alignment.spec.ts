import { test, expect, type Locator } from '@playwright/test';

import { themes, type Theme } from '@skipbo/game-core';
import { expectThemeClass, gotoFixture } from './helpers.ts';

/**
 * A card played onto a build pile flies there as a positioned element, then
 * settles in normal flow. If the settled card is not itself a positioned
 * element, its absolutely-positioned corner number resolves against the pile
 * container instead, lands one border-width up and to the left, and visibly
 * jumps the moment the animation ends.
 *
 * The talon card is the reference: it is positioned, and is the same size as
 * a build-pile card. Both must place the corner number at the same offset
 * from the card's own edge.
 */
const cornerOffset = (card: Locator) =>
  card.evaluate((el) => {
    const corner = el.querySelector('.card-corner-number');
    if (!corner) throw new Error('card has no corner number');
    const cardBox = el.getBoundingClientRect();
    const cornerBox = corner.getBoundingClientRect();
    return { x: cornerBox.left - cardBox.left, y: cornerBox.top - cardBox.top };
  });

test.describe('Card corner alignment', () => {
  for (const theme of themes.map(({ value }) => value as Theme)) {
    test(`@desktop ${theme} build-pile corner number sits where it does on the talon`, async ({ page }) => {
      await gotoFixture(page, 'ready-human', theme);
      await expectThemeClass(page, theme);

      const buildCard = page.locator('[data-build-pile] .card.normal-card').first();
      const talonCard = page.getByTestId('local-player-area').locator('.stock-pile .card.normal-card').first();

      const build = await cornerOffset(buildCard);
      const talon = await cornerOffset(talonCard);

      expect(build.x, `${theme}: horizontal corner offset`).toBeCloseTo(talon.x, 0);
      expect(build.y, `${theme}: vertical corner offset`).toBeCloseTo(talon.y, 0);
    });
  }
});
