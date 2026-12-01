import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore first' }).click();
});
test('edit a link, undo its deletion, reload and find it in a backup', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add link', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill('Reference');
  await dialog.getByLabel('Website address').fill('example.org');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'More actions · Reference' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'More actions · Reference' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Reference' })).toHaveAttribute(
    'href',
    'https://example.org/',
  );
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const backup = await download;
  expect(backup.suggestedFilename()).toMatch(/^gtab-backup-/);
  const path = await backup.path();
  await page.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restore defaults' }).click();
  await expect(page.getByRole('link', { name: 'Reference' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  await page.getByLabel('Restore backup').setInputFiles(path!);
  await page.getByRole('button', { name: 'Restore and overwrite' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Reference' })).toHaveAttribute(
    'href',
    'https://example.org/',
  );
});
test('composing Enter never navigates and a submitted search is recorded once', async ({
  page,
}) => {
  const input = page.getByPlaceholder('Search, or enter what you want to explore');
  await expect(input).toBeFocused();
  await input.fill('拼音');
  await input.dispatchEvent('compositionstart');
  await input.press('Enter');
  await expect(page).toHaveURL(/127.0.0.1/);
  await input.dispatchEvent('compositionend');
  await page.route('https://www.google.com/search**', (route) => route.fulfill({ body: 'search' }));
  await input.press('Enter');
  await expect(page).toHaveURL(/google.com\/search/);
  await page.goBack();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('gtab:v1:history') ?? '{}').items?.length,
      ),
    )
    .toBe(1);
});
test('two tabs adding pages do not overwrite one another', async ({ page, context }) => {
  const second = await context.newPage();
  await second.goto('/');
  await Promise.all(
    [page, second].map(async (tab, i) => {
      await tab.getByRole('button', { name: 'Add page', exact: true }).click();
      await tab
        .getByRole('dialog')
        .getByLabel('Name', { exact: true })
        .fill('Page ' + i);
      await tab.getByRole('button', { name: 'Save', exact: true }).click();
    }),
  );
  for (const tab of [page, second])
    for (const title of ['Page 0', 'Page 1'])
      await expect(tab.getByRole('button', { name: title, exact: true })).toBeVisible();
});
