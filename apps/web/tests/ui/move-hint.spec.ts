import { expect, test, type Page } from '@playwright/test';

import { gotoApp } from './helpers';

/**
 * « Indice », driven against a real local game: the hint selects a card of the
 * human's and lights its destination, and never makes the move itself.
 * Fixtures can't be used — `FixtureApp` mounts no hint button.
 */

const humanArea = (page: Page) => page.getByTestId('local-player-area');

const waitForHumanTurn = async (page: Page) => {
  await expect(humanArea(page)).toHaveAttribute('data-player-state', 'active');
  await page.waitForFunction(() => document.querySelectorAll('.animated-card').length === 0);
};

const builtCardCount = (page: Page) => page.locator('[data-build-pile] .card:not(.empty-card)').count();

/** The pile named by `body[data-move-hint]`, resolved the way the CSS does. */
const hintedPile = async (page: Page) => {
  const value = await page.locator('body').getAttribute('data-move-hint');
  const match = /^(build|discard)-(\d)$/.exec(value ?? '');

  expect(match, `body[data-move-hint] = ${value}`).not.toBeNull();
  const [, kind, index] = match!;

  return kind === 'build'
    ? page.locator(`.build-pile[data-build-pile="${index}"]`)
    : humanArea(page).locator(`.discard-pile-stack[data-pile-index="${index}"]`);
};

const expectHintShown = async (page: Page) => {
  await expect(humanArea(page).locator('.card.selected')).toHaveCount(1);
  await expect(page.locator('body')).toHaveAttribute('data-move-hint', /^(build|discard)-\d$/);

  const pile = await hintedPile(page);
  await expect(pile).toBeVisible();
  // The highlight is drawn in a pseudo-element: the label is its content.
  expect(await pile.evaluate((element) => getComputedStyle(element, '::after').content)).toBe('"Indice"');
};

for (const project of ['@desktop', '@mobile'] as const) {
  test(`${project} Indice selects a card and highlights its destination without playing`, async ({ page }) => {
    await gotoApp(page);
    await waitForHumanTurn(page);

    const hintButton = page.getByTestId('hint-button');
    await expect(hintButton).toBeInViewport();
    await expect(hintButton).toBeEnabled();

    const builtBefore = await builtCardCount(page);
    await hintButton.click();

    await expectHintShown(page);
    await expect(page.getByTestId('hint-count')).toHaveText('1');

    // Selection first, then play or discard: the hint never moved a card, and it
    // is still the human's turn.
    expect(await builtCardCount(page)).toBe(builtBefore);
    await expect(humanArea(page)).toHaveAttribute('data-player-state', 'active');
  });
}

test('@desktop Indice is cleared when the player picks another card', async ({ page }) => {
  await gotoApp(page);
  await waitForHumanTurn(page);

  await page.getByTestId('hint-button').click();
  await expectHintShown(page);

  // Click a hand card that is not the hinted one.
  const hand = humanArea(page).locator('[data-card-index] .card');
  const count = await hand.count();
  for (let index = 0; index < count; index++) {
    const candidate = hand.nth(index);
    if (!(await candidate.evaluate((element) => element.classList.contains('selected')))) {
      await candidate.click();
      break;
    }
  }

  await expect(page.locator('body')).not.toHaveAttribute('data-move-hint');
});

test('@desktop h asks for a hint from the keyboard', async ({ page }) => {
  await gotoApp(page);
  await waitForHumanTurn(page);

  await page.keyboard.press('h');

  await expectHintShown(page);
});
