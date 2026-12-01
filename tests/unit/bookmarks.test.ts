import { it, expect } from 'vitest';
import { initialWorkspace } from '@/domain/model';
import { importBookmarks } from '@/domain/bookmarks';
it('skips unsafe bookmarks without erasing a page and splits overflow', () => {
  const lib = initialWorkspace().pages;
  expect(
    importBookmarks(lib, 'home', [{ id: 'x', title: '', url: 'about:blank' }], true, 'Import')
      .count,
  ).toBe(0);
  expect(lib.pages[0]!.items).toHaveLength(3);
  const nodes = Array.from({ length: 50 }, (_, i) => ({
    id: String(i),
    title: '',
    url: 'https://example.org/' + i,
  }));
  const report = importBookmarks(
    lib,
    'home',
    [{ id: 'root', title: '', children: [...nodes, nodes[0]!] }],
    true,
    'Import',
  );
  expect(report).toEqual({ count: 50, skipped: 1 });
  expect(lib.pages.map((p) => p.items.length)).toEqual([48, 2]);
});
