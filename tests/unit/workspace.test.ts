import { describe, it, expect, vi } from 'vitest';
import { websiteAddress } from '@/domain/url';
import { recoverPages, recoverSlice } from '@/domain/recovery';
import { initialWorkspace } from '@/domain/model';
import { changeSlice } from '@/services/persistence';
import { createWebPlatform } from '@/platform/web';
describe('workspace', () => {
  it('accepts websites only', () => {
    for (const url of [
      'javascript:alert(1)',
      'file:///etc',
      'chrome://settings',
      'data:text/plain,x',
      'about:blank',
      'invalid',
    ])
      expect(websiteAddress(url)).toBeNull();
    expect(websiteAddress('localhost:3000')).toBe('https://localhost:3000/');
  });
  it('recovers safe siblings and valid preferences', () => {
    const pages = initialWorkspace().pages;
    pages.pages[0]!.items.push({ kind: 'link', id: 'bad', name: 'bad', url: 'javascript:bad' });
    expect(recoverPages(pages).skippedUnsafeLinks).toBe(1);
    expect(
      recoverSlice('preferences', { schemaVersion: 1, theme: 'dark', searchEngine: 'invalid' })
        .slice.theme,
    ).toBe('dark');
  });
  it('serializes edits and leaves stored state intact on failure', async () => {
    localStorage.clear();
    const platform = createWebPlatform();
    await Promise.all(
      ['a', 'b'].map((query) =>
        changeSlice(platform, 'history', (history) => {
          history.items.push({ query, at: 1 });
        }),
      ),
    );
    vi.spyOn(platform.storage, 'set').mockRejectedValue(new Error('quota'));
    await expect(
      changeSlice(platform, 'history', (h) => {
        h.items = [];
      }),
    ).rejects.toThrow();
    expect(await platform.storage.get('history')).toMatchObject({
      items: [{ query: 'a' }, { query: 'b' }],
    });
  });
});
