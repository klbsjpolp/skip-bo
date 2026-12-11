import { expect, test } from '@playwright/test';

import { gotoApp } from './helpers.ts';

/**
 * The toolbar carries Nouvelle partie, Indice, Historique and the theme
 * switcher. On the narrowest phones still in use (375px: iPhone SE / mini) it
 * must fit on one row in every theme's fonts, the random-theme button included.
 */
for (const theme of ['theme-rummy', 'theme-origami', 'theme-picado', 'theme-minecraft']) {
  test(`@mobile the toolbar fits a 375px phone in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await gotoApp(page, { theme });

    const toolbar = page.getByTestId('app-toolbar');
    await expect(page.getByRole('button', { name: 'Thème aléatoire' })).toBeInViewport({ ratio: 1 });
    const overflow = await toolbar.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
