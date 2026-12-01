import { expect, it } from 'vitest';
import {
  matchEnginePrefix,
  matchLibraryLinks,
  rememberSearch,
  searchAddress,
} from '@/domain/search';
import { initialWorkspace, type Link } from '@/domain/model';
it('encodes literal characters and limits independent history', () => {
  expect(new URL(searchAddress('baidu', '中文 &?')).searchParams.get('wd')).toBe('中文 &?');
  const history = initialWorkspace().history;
  for (let i = 0; i < 52; i++) rememberSearch(history, 'word' + i);
  rememberSearch(history, 'Word5');
  expect(history.items).toHaveLength(50);
  expect(history.items[0]?.query).toBe('Word5');
});

it('recognizes only the complete engine shortcuts including one ASCII space', () => {
  expect(['g ', 'B ', 'Bd ', 'D '].map(matchEnginePrefix)).toEqual([
    'google',
    'bing',
    'baidu',
    'duckduckgo',
  ]);
  for (const text of ['go ', 'github ', 'b', ' b ', 'b  ', 'b\u3000', 'bd news']) {
    expect(matchEnginePrefix(text)).toBeNull();
  }
});

it('ranks nested and cross-page matches by name, host and current page', () => {
  const library = initialWorkspace().pages;
  const link = (id: string, name: string, host: string): Link => ({
    kind: 'link',
    id,
    name,
    url: 'https://' + host + '/',
  });
  library.pages[0]!.items = [
    link('inside-name', 'My handbook', 'reading.com'),
    link('other-name', 'Book club', 'club.com'),
  ];
  library.activePageId = 'work';
  library.pages.push({
    id: 'work',
    name: 'Work',
    items: [
      {
        kind: 'folder',
        id: 'folder',
        name: 'Sites',
        links: [
          link('host', 'Library', 'www.bookmarks.com'),
          link('active-name', 'Book cases', 'cases.com'),
        ],
      },
      link('inside-host', 'Gifts', 'scrapbooks.com'),
    ],
  });
  const matches = matchLibraryLinks(library, ' BoOk ');
  expect(matches.map(({ link }) => link.id)).toEqual([
    'active-name',
    'other-name',
    'host',
    'inside-host',
  ]);
  expect(matches[0]).toMatchObject({ pageId: 'work', pageName: 'Work' });
  expect(matchLibraryLinks(library, 'book', 1)).toEqual(matches.slice(0, 1));
  expect(matchLibraryLinks(library, '  ')).toEqual([]);
});
