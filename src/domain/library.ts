import { limits, type Entry, type Link, type QuickPage, type Slices } from './model';
import { addressKey, websiteAddress } from './url';
export class WorkspaceIssue extends Error {}
type Library = Slices['pages'];
type Folder = Extract<Entry, { kind: 'folder' }>;
export function issue(key: string): never {
  throw new WorkspaceIssue(key);
}
export function pageById(library: Library, id: string) {
  return library.pages.find((page) => page.id === id) ?? issue('missing');
}
export function pageLinks(page: QuickPage) {
  return page.items.flatMap((entry) => (entry.kind === 'link' ? [entry] : entry.links));
}
export function findEntry(page: QuickPage, id: string) {
  for (const entry of page.items) {
    if (entry.id === id) return { entry, parent: null, index: page.items.indexOf(entry) };
    if (entry.kind === 'folder') {
      const index = entry.links.findIndex((link) => link.id === id);
      if (index >= 0) return { entry: entry.links[index]!, parent: entry, index };
    }
  }
  return issue('missing');
}
function title(name: string, max: number) {
  const trimmed = name.trim();
  if (!trimmed) issue('nameRequired');
  if (trimmed.length > max)
    issue(
      max === limits.title
        ? 'linkNameLong'
        : max === limits.pageTitle
          ? 'pageNameLong'
          : 'invalidName',
    );
  return trimmed;
}
export function savePage(library: Library, name: string, pageId?: string) {
  const checked = title(name, limits.pageTitle);
  if (
    library.pages.some(
      (page) => page.id !== pageId && page.name.toLowerCase() === checked.toLowerCase(),
    )
  )
    issue('duplicatePage');
  if (pageId) {
    pageById(library, pageId).name = checked;
    return;
  }
  if (library.pages.length >= limits.pages) issue('pageLimit');
  const id = crypto.randomUUID();
  library.pages.push({ id, name: checked, items: [] });
  library.activePageId = id;
}
export function deletePage(library: Library, id: string) {
  const page = pageById(library, id);
  if (library.pages.length === 1) issue('lastPage');
  const index = library.pages.indexOf(page);
  library.pages.splice(index, 1);
  if (library.activePageId === id)
    library.activePageId = library.pages[Math.min(index, library.pages.length - 1)]!.id;
}
export function shiftPosition<T>(entries: T[], index: number, offset: number) {
  if (index < 0 || index + offset < 0 || index + offset >= entries.length) return;
  const [moving] = entries.splice(index, 1);
  entries.splice(index + offset, 0, moving!);
}
export function saveLink(
  page: QuickPage,
  name: string,
  address: string,
  id?: string,
  folderId?: string,
) {
  const checked = title(name, limits.title);
  const url = websiteAddress(address);
  if (!url) issue('invalidUrl');
  if (pageLinks(page).some((link) => link.id !== id && addressKey(link.url) === addressKey(url)))
    issue('duplicate');
  if (id) {
    const { entry } = findEntry(page, id);
    if (entry.kind !== 'link') issue('missing');
    Object.assign(entry, { name: checked, url });
    return;
  }
  // AI modified: a folder has its own capacity while URL uniqueness still applies to the whole page.
  const folder = folderId === undefined ? undefined : findEntry(page, folderId).entry;
  if (folder && folder.kind !== 'folder') issue('missing');
  const entries = folder?.links ?? page.items;
  if (entries.length >= (folder ? limits.folder : limits.entries))
    issue(folder ? 'folderLimit' : 'entryLimit');
  entries.push({ id: crypto.randomUUID(), kind: 'link', name: checked, url });
}
export function renameFolder(page: QuickPage, id: string, name: string) {
  const { entry } = findEntry(page, id);
  if (entry.kind !== 'folder') issue('missing');
  entry.name = title(name, limits.folderTitle);
}
function collapse(page: QuickPage, folder: Folder | null) {
  if (folder && folder.links.length <= 1) {
    page.items.splice(page.items.indexOf(folder), 1, ...folder.links);
  }
}
function detach(page: QuickPage, id: string) {
  const location = findEntry(page, id);
  (location.parent?.links ?? page.items).splice(location.index, 1);
  return location;
}
export function dissolveFolder(page: QuickPage, id: string) {
  const { entry, index } = findEntry(page, id);
  if (entry.kind !== 'folder') issue('missing');
  if (page.items.length - 1 + entry.links.length > limits.entries) issue('entryLimit');
  page.items.splice(index, 1, ...entry.links);
}
export type Destination =
  | { kind: 'page'; pageId: string }
  | { kind: 'before' | 'after' | 'inside'; pageId: string; targetId: string };
export function moveEntry(
  library: Library,
  sourcePageId: string,
  id: string,
  destination: Destination,
  folderName: string,
) {
  const source = pageById(library, sourcePageId),
    target = pageById(library, destination.pageId);
  const original = findEntry(source, id);
  if (
    destination.kind !== 'page' &&
    (destination.targetId === id ||
      (original.entry.kind === 'folder' &&
        original.entry.links.some((link) => link.id === destination.targetId)))
  )
    return;
  if (destination.kind === 'inside' && original.parent?.id === destination.targetId) return;
  if (target !== source) {
    const occupied = new Set(pageLinks(target).map((link) => addressKey(link.url)));
    const incoming = original.entry.kind === 'link' ? [original.entry] : original.entry.links;
    if (incoming.some((link) => occupied.has(addressKey(link.url)))) issue('duplicate');
  }
  // AI modified: finish moving before collapsing the old folder, so reordering its last two links is safe.
  const { entry, parent } = detach(source, id);
  let createdId: string | undefined;
  if (destination.kind === 'page') {
    target.items.push(entry);
  } else {
    const location = findEntry(target, destination.targetId);
    if (destination.kind === 'inside') {
      if (entry.kind !== 'link') issue('missing');
      if (location.entry.kind === 'folder') {
        if (location.entry.links.length >= limits.folder) issue('folderLimit');
        location.entry.links.push(entry);
      } else {
        if (location.parent) issue('missing');
        createdId = crypto.randomUUID();
        target.items.splice(location.index, 1, {
          id: createdId,
          kind: 'folder',
          name: folderName,
          links: [location.entry, entry],
        });
      }
    } else {
      const index = location.index + Number(destination.kind === 'after');
      if (location.parent) {
        if (entry.kind !== 'link') issue('missing');
        if (location.parent.links.length >= limits.folder) issue('folderLimit');
        location.parent.links.splice(index, 0, entry);
      } else target.items.splice(index, 0, entry);
    }
  }
  collapse(source, parent);
  if (target.items.length > limits.entries) issue('entryLimit');
  return createdId;
}
export function deleteEntry(page: QuickPage, id: string) {
  const { parent } = findEntry(page, id);
  const folderIndex = parent ? page.items.indexOf(parent) : -1;
  const { entry, index } = detach(page, id);
  const sibling = parent?.links.length === 1 ? parent.links[0]!.id : undefined;
  collapse(page, parent);
  // AI modified: undo only the removed entry, preserving unrelated edits in another tab.
  return (current: QuickPage) => {
    const occupied = new Set(pageLinks(current).map((link) => addressKey(link.url)));
    if (
      (entry.kind === 'folder' ? entry.links : [entry]).some((link) =>
        occupied.has(addressKey(link.url)),
      )
    )
      issue('duplicate');
    if (parent && entry.kind === 'link') {
      const folder = current.items.find((candidate) => candidate.id === parent.id);
      if (folder?.kind === 'folder') {
        if (folder.links.length >= limits.folder) issue('folderLimit');
        folder.links.splice(index, 0, entry);
        return;
      }
      const survivor = current.items.find((candidate) => candidate.id === sibling);
      if (survivor?.kind === 'link') {
        const links: Link[] = [survivor];
        links.splice(index, 0, entry);
        current.items.splice(current.items.indexOf(survivor), 1, { ...parent, links });
        return;
      }
    }
    if (current.items.length >= limits.entries) issue('entryLimit');
    current.items.splice(parent ? Math.max(0, folderIndex) : index, 0, entry);
  };
}
