import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })),
  ).toEqual([]);
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore first' }).click();
});
test('settings and editing remain keyboard accessible in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 640 });
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.getByRole('button', { name: 'Settings', exact: true }).focus();
    await page.keyboard.press('Enter');
    for (const tab of ['Search', 'Appearance and language', 'Data', 'About']) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      await checkAccessibility(page);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
    await page.keyboard.press('e');
    await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
    await checkAccessibility(page);
    await page.keyboard.press('Escape');
  }
});
test('drag center groups links and the keyboard menu can move them out', async ({ page }) => {
  const source = page.locator('[data-entry="starter-0"]'),
    target = page.locator('[data-entry="starter-1"]');
  const a = (await source.boundingBox())!,
    b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
  await expect(target).toHaveAttribute('data-drop-intent', 'inside');
  await page.mouse.up();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Name', { exact: true }).fill('Reading');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page
    .getByRole('button', { name: /Reading/ })
    .first()
    .click();
  await expect(dialog.getByText('2 links')).toBeVisible();
  // AI modified: audit once the native modal is painted and axe can recognize its active scope.
  await expect(dialog).toHaveCSS('opacity', '1');
  await checkAccessibility(page);
  await dialog.getByRole('button', { name: 'More actions · GitHub' }).click();
  await page.getByRole('menuitem', { name: 'Move to', exact: true }).click();
  await dialog.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Google' })).toBeVisible();
});
test('adds a countdown, validates work hours and persists the configuration', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Add widget' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Work countdown' }).click();
  await page.getByRole('button', { name: 'Configure · Work countdown' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('End time').fill('08:00');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('later');
  await dialog.getByLabel('End time').fill('19:00');
  await dialog.getByRole('button', { name: '09:30–18:30' }).click();
  await expect(dialog.getByLabel('Start time')).toHaveValue('09:30');
  await expect(dialog.getByLabel('End time')).toHaveValue('18:30');
  await dialog.getByRole('button', { name: 'Every day' }).click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('gtab:v1:widgets')!).widgets[1]),
  ).toMatchObject({ start: '09:30', end: '18:30', days: [1, 2, 3, 4, 5, 6, 0] });
});

test('homepage shortcuts respect text entry and the active dialog', async ({ page }) => {
  const theme = page.getByRole('button', { name: 'Theme', exact: true });
  await theme.focus();
  await page.keyboard.press('t');
  await expect(theme).not.toHaveAttribute('data-theme-mode', 'system');
  await page.keyboard.press('/');
  const search = page.getByRole('combobox', { name: 'Search', exact: true });
  await expect(search).toBeFocused();
  await search.pressSequentially('test123n');
  await search.press('Control+k');
  await search.press('x');
  await expect(search).toHaveValue('x');
  await theme.focus();
  await page.keyboard.press('n');
  const form = page.getByRole('dialog', { name: 'Add link' });
  const name = form.getByLabel('Name', { exact: true });
  await name.evaluate((input) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'https://figma.com');
    input.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }),
    );
  });
  await expect(name).toHaveValue('Figma');
  await name.press('Control+k');
  await expect(name).toBeFocused();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('link', { name: 'Figma' })).toHaveAttribute(
    'href',
    'https://figma.com/',
  );
});

test('adds directly to a folder and drags a link onto a numbered page', async ({ page }) => {
  // AI modified: start with a populated, saved folder so editing it can be tested from reading mode.
  await page.evaluate(() => {
    localStorage.setItem(
      'gtab:v1:pages',
      JSON.stringify({
        schemaVersion: 1,
        activePageId: 'home',
        pages: [
          {
            id: 'home',
            name: 'Home',
            items: [
              {
                kind: 'folder',
                id: 'design',
                name: 'Design',
                links: [
                  { kind: 'link', id: 'figma', name: 'Figma', url: 'https://figma.com/' },
                  { kind: 'link', id: 'notion', name: 'Notion', url: 'https://notion.so/' },
                ],
              },
              { kind: 'link', id: 'github', name: 'GitHub', url: 'https://github.com/' },
            ],
          },
          { id: 'work', name: 'Work', items: [] },
        ],
      }),
    );
  });
  await page.reload();
  await page.getByRole('button', { name: /Design/ }).click();
  const folder = page.getByRole('dialog', { name: 'Design' });
  await folder.getByRole('button', { name: 'Add link', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add link' });
  await form.getByLabel('Website address').fill('https://youtube.com');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(folder.getByRole('link', { name: 'YouTube' })).toHaveAttribute(
    'href',
    'https://youtube.com/',
  );
  await folder.getByRole('button', { name: 'Close', exact: true }).click();
  const source = page.locator('[data-entry="github"]');
  const work = page.getByRole('button', { name: 'Work', exact: true });
  const start = (await source.boundingBox())!,
    end = (await work.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 });
  await expect(work).toHaveAttribute('data-drop-intent', 'page');
  await page.mouse.up();
  await expect(source).toHaveCount(0);
  await work.focus();
  await page.keyboard.press('2');
  await expect(work).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('button', { name: /Design/ })).toBeVisible();
});
