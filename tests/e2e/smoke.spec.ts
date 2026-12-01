import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('web shell loads cleanly without accessibility violations', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'gtab', exact: true })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
