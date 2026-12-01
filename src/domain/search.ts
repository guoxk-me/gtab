import { pageLinks } from './library';
import { limits, type Engine, type Link, type Slices } from './model';
export const searchProviders: Record<Engine, { base: string; key: string }> = {
  google: { base: 'https://www.google.com/search', key: 'q' },
  bing: { base: 'https://www.bing.com/search', key: 'q' },
  baidu: { base: 'https://www.baidu.com/s', key: 'wd' },
  duckduckgo: { base: 'https://duckduckgo.com/', key: 'q' },
};
export function searchAddress(engine: Engine, query: string) {
  const provider = searchProviders[engine];
  const address = new URL(provider.base);
  address.searchParams.set(provider.key, query.trim());
  return address.href;
}
const enginePrefixes: ReadonlyMap<string, Engine> = new Map([
  ['g ', 'google'],
  ['b ', 'bing'],
  ['bd ', 'baidu'],
  ['d ', 'duckduckgo'],
]);
// AI modified: only a complete command consumes the input, including its trailing space.
export function matchEnginePrefix(input: string): Engine | null {
  return enginePrefixes.get(input.toLowerCase()) ?? null;
}
export function matchLibraryLinks(library: Slices['pages'], query: string, limit = 4) {
  const term = query.trim().toLowerCase();
  const matches: { link: Link; pageId: string; pageName: string; rank: number }[] = [];
  if (!term || limit <= 0) return [];
  for (const page of library.pages) {
    for (const link of pageLinks(page)) {
      const name = link.name.toLowerCase();
      const host = new URL(link.url).hostname.replace(/^www\./, '');
      let rank = 4;
      if (name.startsWith(term)) rank = 0;
      else if (host.startsWith(term)) rank = 2;
      else if (!name.includes(term) && !host.includes(term)) continue;
      // AI modified: prefer the active page within each match quality, including nested links.
      matches.push({
        link,
        pageId: page.id,
        pageName: page.name,
        rank: rank + Number(page.id !== library.activePageId),
      });
    }
  }
  return matches
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ link, pageId, pageName }) => ({ link, pageId, pageName }));
}
// AI modified: repeating a search promotes the existing query instead of consuming another slot.
export function rememberSearch(history: Slices['history'], query: string) {
  const term = query.trim();
  if (!term) return;
  history.items = [
    { query: term, at: Date.now() },
    ...history.items.filter((entry) => entry.query.toLowerCase() !== term.toLowerCase()),
  ].slice(0, limits.history);
}
