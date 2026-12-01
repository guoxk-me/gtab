import { chromium, test, expect } from '@playwright/test';
import { resolve } from 'node:path';
// AI modified: use an isolated Chromium profile to exercise the packaged override and native storage.
test('Chrome MV3 replaces a new tab and persists settings offline', async () => {
  const extension = resolve('.output/chrome-mv3');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  });
  try {
    await context.setOffline(true);
    const page = await context.newPage();
    await page.goto('chrome://newtab');
    await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await page.getByRole('button', { name: 'Explore first' }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('tab', { name: 'Data', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Import bookmarks', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Explore first' })).toHaveCount(0);
  } finally {
    await context.close();
  }
});
