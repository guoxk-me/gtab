import * as v from 'valibot';
import {
  initialWorkspace,
  limits,
  linkSchema,
  pageSchema,
  schemas,
  type QuickPage,
  type SliceKey,
  type Slices,
} from './model';
import { websiteAddress, addressKey } from './url';
export function isRecord(candidate: unknown): candidate is Record<string, unknown> {
  return typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate);
}
// AI modified: recover intact siblings when one bookmark or preference was damaged.
export function recoverPages(raw: unknown) {
  const pages: QuickPage[] = [];
  const ids = new Set<string>();
  let skippedUnsafeLinks = 0;
  let corrupted = false;
  const source =
    isRecord(raw) && raw.schemaVersion === 1 && Array.isArray(raw.pages) ? raw.pages : [];
  function takeId(id: string) {
    if (ids.has(id)) {
      corrupted = true;
      return false;
    }
    ids.add(id);
    return true;
  }
  for (const candidate of source.slice(0, limits.pages)) {
    if (!isRecord(candidate) || !Array.isArray(candidate.items)) {
      corrupted = true;
      continue;
    }
    const shell = v.safeParse(pageSchema, { ...candidate, items: [] });
    if (!shell.success || !takeId(shell.output.id)) {
      corrupted = true;
      continue;
    }
    const page = shell.output;
    const addresses = new Set<string>();
    function recoverLink(candidate: unknown) {
      const checked = v.safeParse(linkSchema, candidate);
      if (!checked.success) {
        corrupted = true;
        return;
      }
      const link = checked.output;
      const url = websiteAddress(link.url);
      if (!url) {
        skippedUnsafeLinks++;
        corrupted = true;
        return;
      }
      if (addresses.has(addressKey(url)) || !takeId(link.id)) {
        corrupted = true;
        return;
      }
      addresses.add(addressKey(url));
      return { ...link, url };
    }
    for (const entry of candidate.items.slice(0, limits.entries)) {
      if (
        isRecord(entry) &&
        entry.kind === 'folder' &&
        typeof entry.id === 'string' &&
        entry.id &&
        typeof entry.name === 'string' &&
        entry.name.trim() &&
        entry.name.length <= limits.folderTitle &&
        Array.isArray(entry.links) &&
        takeId(entry.id)
      ) {
        const links = entry.links
          .slice(0, limits.folder)
          .map(recoverLink)
          .filter((x) => x !== undefined);
        if (entry.links.length > limits.folder) corrupted = true;
        page.items.push(
          links.length === 1
            ? links[0]!
            : { kind: 'folder', id: entry.id, name: entry.name, links },
        );
      } else {
        const link = recoverLink(entry);
        if (link) page.items.push(link);
      }
    }
    if (candidate.items.length > limits.entries) corrupted = true;
    pages.push(page);
  }
  const activePageId =
    isRecord(raw) && pages.some((page) => page.id === raw.activePageId)
      ? String(raw.activePageId)
      : pages[0]?.id;
  return {
    slice: activePageId
      ? { schemaVersion: 1 as const, activePageId, pages }
      : initialWorkspace().pages,
    corrupted:
      corrupted ||
      !activePageId ||
      source.length > limits.pages ||
      !isRecord(raw) ||
      raw.activePageId !== activePageId,
    skippedUnsafeLinks,
  };
}
export function recoverSlice<K extends SliceKey>(
  key: K,
  raw: unknown,
): { slice: Slices[K]; corrupted: boolean } {
  const fallback = initialWorkspace()[key];
  if (raw === null) return { slice: fallback, corrupted: false };
  if (key === 'pages') {
    const recovered = recoverPages(raw);
    return { slice: recovered.slice as Slices[K], corrupted: recovered.corrupted };
  }
  if (key === 'widgets' && isRecord(raw) && raw.schemaVersion === 1 && Array.isArray(raw.widgets)) {
    const widgets: Slices['widgets']['widgets'] = [];
    for (const candidate of raw.widgets) {
      const checked = v.safeParse(schemas.widgets, { schemaVersion: 1, widgets: [candidate] });
      const widget = checked.success ? checked.output.widgets[0] : undefined;
      if (widget && !widgets.some((w) => w.kind === widget.kind)) widgets.push(widget);
    }
    return {
      slice: { schemaVersion: 1, widgets } as Slices[K],
      corrupted: widgets.length !== raw.widgets.length,
    };
  }
  if (key === 'history' && isRecord(raw) && raw.schemaVersion === 1 && Array.isArray(raw.items)) {
    const items: Slices['history']['items'] = [];
    const seen = new Set<string>();
    for (const candidate of raw.items) {
      const checked = v.safeParse(schemas.history, { schemaVersion: 1, items: [candidate] });
      const query = checked.success ? checked.output.items[0] : undefined;
      if (!query || seen.has(query.query.toLowerCase())) continue;
      seen.add(query.query.toLowerCase());
      items.push(query);
      if (items.length === limits.history) break;
    }
    return {
      slice: { schemaVersion: 1, items } as Slices[K],
      corrupted: items.length !== raw.items.length,
    };
  }
  const checked = v.safeParse(schemas[key], raw);
  if (checked.success) return { slice: checked.output as Slices[K], corrupted: false };
  if (key === 'preferences' && isRecord(raw) && raw.schemaVersion === 1) {
    const prefs = initialWorkspace().preferences;
    Object.assign(
      prefs,
      Object.fromEntries(
        Object.entries(schemas.preferences.entries).flatMap(([field, schema]) =>
          v.safeParse(schema, raw[field]).success ? [[field, raw[field]]] : [],
        ),
      ),
    );
    return { slice: prefs as Slices[K], corrupted: true };
  }
  return { slice: fallback, corrupted: true };
}
