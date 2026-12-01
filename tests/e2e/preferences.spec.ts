import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for (const systemTheme of ['light', 'dark'] as const) {
  test(`theme button cycles directly and follows a ${systemTheme} system`, async ({ page }) => {
    const opposite = systemTheme === 'light' ? 'dark' : 'light';
    await page.emulateMedia({ colorScheme: systemTheme });
    await page.goto('/');
    const root = page.locator('html');
    const button = page.getByRole('button', { name: 'Theme', exact: true });
    await expect(button).toHaveAttribute('data-theme-mode', 'system');
    await expect(root).toHaveAttribute('data-theme', systemTheme);
    await expect(root).not.toHaveAttribute('data-theme-transition', 'true');
    for (const mode of [opposite, systemTheme, 'system']) {
      await button.click();
      await expect(button).toHaveAttribute('data-theme-mode', mode);
      await expect(button.locator('.theme-glyph [data-active="true"]')).toHaveClass(
        new RegExp(mode),
      );
      await expect(root).toHaveAttribute('data-theme', mode === 'system' ? systemTheme : mode);
      await expect(
        page.getByRole('menu').or(page.getByRole('dialog')).or(page.getByRole('alert')),
      ).toHaveCount(0);
      expect(
        await page.evaluate(() => JSON.parse(localStorage.getItem('gtab:v1:preferences')!).theme),
      ).toBe(mode);
    }
    await page.emulateMedia({ colorScheme: opposite });
    await expect(root).toHaveAttribute('data-theme', opposite);
    await expect(button).toHaveAttribute('data-theme-mode', 'system');
    // AI modified: issue both clicks before storage resolves to exercise the locked cycle.
    await button.evaluate((element: HTMLButtonElement) => {
      element.click();
      element.click();
    });
    await expect(button).toHaveAttribute('data-theme-mode', opposite);
    await page.reload();
    await expect(button).toHaveAttribute('data-theme-mode', opposite);
    await expect(root).not.toHaveAttribute('data-theme-transition', 'true');
  });
}
test('engine choice preserves the query and arrow selection submits exactly one history entry', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('gtab:v1:meta')) {
      localStorage.setItem(
        'gtab:v1:meta',
        JSON.stringify({ schemaVersion: 1, welcomed: true, editTipSeen: true }),
      );
      localStorage.setItem(
        'gtab:v1:history',
        JSON.stringify({ schemaVersion: 1, items: [{ query: 'git commands', at: 1 }] }),
      );
    }
  });
  await page.goto('/');
  const input = page.getByPlaceholder('Search, or enter what you want to explore');
  await input.fill('git');
  await page.getByRole('combobox', { name: 'Search engine' }).click();
  await page.getByRole('option', { name: 'Bing', exact: true }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('git');
  await expect(page.getByRole('option', { name: 'git commands' })).toBeVisible();
  const jump = page
    .getByRole('navigation', { name: 'Quick jump' })
    .getByRole('link', { name: 'GitHub' });
  await expect(jump).toBeVisible();
  await input.press('Tab');
  await expect(jump).toBeFocused();
  await jump.press('Shift+Tab');
  await expect(input).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((issue) => issue.id)).toEqual(
    [],
  );
  await page.route('https://www.bing.com/search**', (route) =>
    route.fulfill({ body: 'Search results' }),
  );
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(page).toHaveURL(/bing.com\/search\?q=git\+commands/);
  await page.goBack();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('gtab:v1:history')!).items.length),
    )
    .toBe(1);
  await input.fill('git');
  await input.press('ArrowDown');
  await input.press('Shift+Delete');
  await expect(page.getByRole('option', { name: 'git commands' })).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('gtab:v1:history')!).items.length),
    )
    .toBe(0);
});
test('search shortcuts clear the input, switch engines and open local destinations', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore first' }).click();
  const input = page.getByRole('combobox', { name: 'Search', exact: true });
  const engine = page.getByRole('combobox', { name: 'Search engine' });
  await input.pressSequentially('b ');
  await expect(input).toHaveValue('');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('gtab:v1:preferences') ?? '{}').searchEngine,
      ),
    )
    .toBe('bing');
  await input.fill('unfinished');
  await engine.dispatchEvent('wheel', { deltaY: 80 });
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('gtab:v1:preferences')!).searchEngine),
    )
    .toBe('baidu');
  await expect(input).toHaveValue('unfinished');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await input.fill('https://example.org/guide');
  const jumps = page.getByRole('navigation', { name: 'Quick jump' });
  await expect(jumps.getByRole('link', { name: /Open URL/ })).toHaveAttribute(
    'href',
    'https://example.org/guide',
  );
  await input.fill('not');
  await page.route('https://www.notion.so/**', (route) => route.fulfill({ body: 'Notion' }));
  await jumps.getByRole('link', { name: 'Notion' }).click();
  await expect(page).toHaveURL('https://www.notion.so/');
});
test('modified Enter opens results while a competing write delays history', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore first' }).click();
  const input = page.getByRole('combobox', { name: 'Search', exact: true });
  await input.fill('popup search');
  // AI modified: hold the same Web Lock used by history writes to exercise transient activation.
  await page.evaluate(
    () =>
      new Promise<void>((locked) => {
        void navigator.locks.request(
          'gtab:workspace',
          () =>
            new Promise<void>((release) => {
              addEventListener('release-search', () => release(), { once: true });
              locked();
            }),
        );
      }),
  );
  await context.route('https://www.google.com/search**', (route) =>
    route.fulfill({ body: 'Search results' }),
  );
  const opened = context.waitForEvent('page');
  await input.press('Control+Enter');
  const results = await opened;
  await expect(results).toHaveURL(/google.com\/search\?q=popup\+search/);
  await expect(input).toHaveValue('popup search');
  await page.evaluate(() => dispatchEvent(new Event('release-search')));
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('gtab:v1:history') ?? '{}').items?.[0]?.query,
      ),
    )
    .toBe('popup search');
});
test('search accepts input while another tab holds the workspace lock', async ({ page }) => {
  await page.addInitScript(() => {
    void navigator.locks.request(
      'gtab:workspace',
      () =>
        new Promise<void>((release) =>
          window.addEventListener('unlock-test', () => release(), { once: true }),
        ),
    );
  });
  await page.goto('/');
  const input = page.getByPlaceholder('Search, or enter what you want to explore');
  await input.fill('draft');
  await expect(page.getByRole('link', { name: 'GitHub' })).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('unlock-test')));
  await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('draft');
});
test('new-tab search uses the saved engine when homepage startup is waiting on storage', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'gtab:v1:preferences',
      JSON.stringify({
        schemaVersion: 1,
        theme: 'system',
        locale: 'system',
        reducedMotion: 'system',
        searchEngine: 'bing',
      }),
    );
    void navigator.locks.request(
      'gtab:workspace',
      () =>
        new Promise<void>((release) => {
          addEventListener('unlock-startup', () => release(), { once: true });
        }),
    );
  });
  let referrer: string | undefined;
  await context.route('https://www.bing.com/search**', (route) => {
    referrer = route.request().headers().referer;
    return route.fulfill({ body: 'Search results' });
  });
  await page.goto('/');
  const input = page.getByRole('combobox', { name: 'Search', exact: true });
  await input.fill('saved engine');
  await expect(page.getByRole('button', { name: 'Theme', exact: true })).toHaveCount(0);
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Search', exact: true }).click({ modifiers: ['Control'] });
  const results = await opened;
  await page.evaluate(() => dispatchEvent(new Event('unlock-startup')));
  await expect(results).toHaveURL(/bing.com\/search\?q=saved\+engine/);
  expect(await results.evaluate(() => window.opener === null)).toBe(true);
  expect(referrer).toBeUndefined();
  await expect(input).toHaveValue('saved engine');
});
test('saved language, theme and reduced motion survive reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Appearance and language' }).click();
  await page
    .getByRole('dialog')
    .getByRole('radiogroup', { name: 'Theme', exact: true })
    .getByRole('radio', { name: 'Dark', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('radiogroup', { name: 'Reduce motion', exact: true })
    .getByRole('radio', { name: 'On', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('radiogroup', { name: 'Language', exact: true })
    .getByRole('radio', { name: '简体中文', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.reload();
  await expect(page.getByRole('button', { name: '设置', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  await page.getByRole('button', { name: '主题', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-transition', 'true');
  await expect(page.locator('.sky-night')).toHaveCSS('transition-duration', '0s');
  expect(
    await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      return pixels.data.some((channel) => channel !== 0);
    }),
  ).toBe(false);
});
test('a blocked storage backend allows temporary edits with a visible warning', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('Disabled', 'SecurityError');
    };
  });
  await page.goto('/');
  await expect(
    page.getByText('Local storage is unavailable. Changes cannot be saved.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Add page', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Temporary');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Temporary', exact: true })).toBeVisible();
});
