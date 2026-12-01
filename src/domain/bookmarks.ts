import type { BookmarkNode } from '@/platform';
import { limits, type Link, type Slices } from './model';
import { pageById, pageLinks } from './library';
import { addressKey, websiteAddress } from './url';
export function importBookmarks(
  library: Slices['pages'],
  id: string,
  nodes: BookmarkNode[],
  replace: boolean,
  prefix: string,
) {
  let page = pageById(library, id);
  const addresses = new Set(replace ? [] : pageLinks(page).map((link) => addressKey(link.url)));
  const links: Link[] = [];
  let skipped = 0;
  let serial = 1;
  const pending = nodes.slice().reverse();
  while (pending.length) {
    const node = pending.pop()!;
    if (node.children) {
      for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]!);
    }
    if (!node.url) continue;
    const url = /^https?:\/\//i.test(node.url) ? websiteAddress(node.url) : null;
    if (!url || addresses.has(addressKey(url))) {
      skipped++;
      continue;
    }
    addresses.add(addressKey(url));
    links.push({
      kind: 'link',
      id: crypto.randomUUID(),
      name: (node.title.trim() || new URL(url).hostname).slice(0, limits.title),
      url,
    });
  }
  // AI modified: an empty or unusable import cannot erase the current page.
  if (replace && links.length) page.items = [];
  let count = 0;
  for (const link of links) {
    if (page.items.length >= limits.entries) {
      if (library.pages.length >= limits.pages) {
        skipped += links.length - count;
        break;
      }
      let name: string;
      do {
        name = prefix + ' ' + serial++;
      } while (library.pages.some((p) => p.name === name));
      page = { id: crypto.randomUUID(), name, items: [] };
      library.pages.push(page);
    }
    page.items.push(link);
    count++;
  }
  return { count, skipped };
}
