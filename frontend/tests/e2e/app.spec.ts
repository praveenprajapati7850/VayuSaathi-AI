import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TABS = [
  'Air Quality',
  'Daily Planner',
  'Indoor Air',
  'Commute',
  'What-If Simulator',
  'Community Hub',
] as const;

async function verifyTabAndA11y(page: Page, tabLabel: string): Promise<void> {
  await page
    .getByRole('button', { name: new RegExp(tabLabel, 'i') })
    .first()
    .click();
  await expect(page.getByRole('main')).toBeVisible();
  const axeReport = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axeReport.violations).toEqual([]);
}

test.describe('VayuSaathi AI — End-to-End & WCAG 2.2 AA Verification', () => {
  test('navigates all 6 modules, searches cities, checks keyboard focus, and passes axe WCAG 2.2 AA', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await TABS.reduce<Promise<void>>(
      (chain, tab) => chain.then(() => verifyTabAndA11y(page, tab)),
      Promise.resolve(),
    );

    // Location modal keyboard flow
    await page.getByRole('button', { name: /Change location/i }).click();
    const searchInput = page.getByLabel(/Search city name/i);
    await expect(searchInput).toBeFocused();
    await searchInput.fill('Beng');
    await page.getByRole('button', { name: /Bengaluru/i }).click();
    await expect(page.getByText(/Bengaluru/i).first()).toBeVisible();
  });

  test('maintains zero horizontal overflow on 320px mobile reflow viewport', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await expect(page.getByRole('main')).toBeVisible();

    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflowPx).toBeLessThanOrEqual(1);
  });
});
