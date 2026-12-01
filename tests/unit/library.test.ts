import { it, expect } from 'vitest';
import { deleteEntry, findEntry, moveEntry, saveLink, savePage } from '@/domain/library';
import { initialWorkspace, limits } from '@/domain/model';
import { suggestSiteName } from '@/domain/url';
it('groups links, dissolves a one-link folder and undoes without losing later edits', () => {
  const library = initialWorkspace().pages;
  const page = library.pages[0]!;
  const folder = moveEntry(
    library,
    'home',
    'starter-0',
    { kind: 'inside', pageId: 'home', targetId: 'starter-1' },
    'Folder',
  );
  expect(folder).toBeTruthy();
  const undo = deleteEntry(page, 'starter-0');
  expect(page.items[0]?.id).toBe('starter-1');
  saveLink(page, 'Other', 'example.org');
  undo(page);
  expect(page.items).toHaveLength(3);
  expect(page.items[0]).toMatchObject({ kind: 'folder', id: folder });
});
it('allows the same URL on another page but rejects duplicates on one page', () => {
  const library = initialWorkspace().pages;
  expect(() => saveLink(library.pages[0]!, 'Git', 'github.com')).toThrow('duplicate');
  savePage(library, 'Work');
  saveLink(library.pages[1]!, 'Git', 'github.com');
  expect(library.pages[1]!.items).toHaveLength(1);
});

it.each([
  ['https://WWW.GITHUB.com/repo', 'GitHub'],
  ['https://notion.so', 'Notion'],
  ['https://docs.vitejs.dev/guide', 'Vitejs'],
  ['localhost:5173', 'Localhost'],
  ['127.0.0.1:8080', '127.0.0.1'],
  ['javascript:alert(1)', ''],
  ['https://user:pass@example.org', ''],
  ['an invalid address', ''],
  ['https://' + 'a'.repeat(40) + '.com', 'A' + 'a'.repeat(limits.title - 1)],
])('suggests a local title for %s', (address, expected) => {
  expect(suggestSiteName(address)).toBe(expected);
});
it('writes into a folder while enforcing its capacity and page-wide uniqueness', () => {
  const library = initialWorkspace().pages;
  const page = library.pages[0]!;
  const folderId = moveEntry(
    library,
    page.id,
    'starter-0',
    { kind: 'inside', pageId: page.id, targetId: 'starter-1' },
    'Work',
  )!;
  saveLink(page, 'Figma', 'figma.com', undefined, folderId);
  const folder = findEntry(page, folderId).entry;
  if (folder.kind !== 'folder') throw new Error('Expected the folder to be preserved');
  expect(folder.links.at(-1)).toMatchObject({ name: 'Figma', url: 'https://figma.com/' });
  expect(() => saveLink(page, 'Duplicate', 'www.notion.so', undefined, folderId)).toThrow(
    'duplicate',
  );
  expect(() => saveLink(page, 'Duplicate', 'figma.com')).toThrow('duplicate');
  for (let index = folder.links.length; index < limits.folder; index++)
    saveLink(page, 'Link ' + index, 'https://example.org/' + index, undefined, folderId);
  expect(() => saveLink(page, 'Too many', 'example.net', undefined, folderId)).toThrow(
    'folderLimit',
  );
  expect(folder.links).toHaveLength(limits.folder);
  expect(page.items).toHaveLength(2);
});
it('rejects a deleted folder or a link passed as a folder', () => {
  const page = initialWorkspace().pages.pages[0]!;
  for (const folderId of ['missing-folder', 'starter-0'])
    expect(() => saveLink(page, 'Figma', 'figma.com', undefined, folderId)).toThrow('missing');
  expect(page.items).toHaveLength(3);
});
