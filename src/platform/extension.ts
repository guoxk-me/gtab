import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';
import { writeBootMirror } from './bootMirror';
import { createLockAdapter } from './locks';
import type { BookmarkNode, PlatformAdapter } from './types';

function toStorageKey(key: string): `local:${string}` {
  return `local:gtab:v1:${key}`;
}

function mapBookmarkNode(node: {
  id: string;
  title?: string;
  url?: string;
  children?: Array<{ id: string; title?: string; url?: string; children?: unknown[] }>;
}): BookmarkNode {
  return {
    id: node.id,
    title: node.title ?? '',
    ...(node.url ? { url: node.url } : {}),
    ...(node.children
      ? {
          children: node.children.map((child) =>
            mapBookmarkNode(child as Parameters<typeof mapBookmarkNode>[0]),
          ),
        }
      : {}),
  };
}

export function createExtensionPlatform(): PlatformAdapter {
  const manifestVersion = browser.runtime?.getManifest?.()?.version || __APP_VERSION__;

  return {
    runtime: {
      kind: 'extension',
      version: manifestVersion,
      syncBootMirror: writeBootMirror,
    },
    storage: {
      async get<T>(key: string): Promise<T | null> {
        return storage.getItem<T>(toStorageKey(key));
      },
      async set<T>(key: string, value: T): Promise<void> {
        await storage.setItem<T>(toStorageKey(key), value);
      },
      async remove(key: string): Promise<void> {
        await storage.removeItem(toStorageKey(key));
      },
      watch<T>(
        key: string,
        callback: (newValue: T | null, oldValue: T | null) => void,
      ): () => void {
        return storage.watch<T>(toStorageKey(key), (newValue, oldValue) => {
          callback(newValue ?? null, oldValue ?? null);
        });
      },
    },
    bookmarks: {
      isSupported: () => Boolean(browser.permissions?.request),
      async hasPermission(): Promise<boolean> {
        if (!browser.permissions?.contains) return false;
        return browser.permissions.contains({ permissions: ['bookmarks'] });
      },
      async requestPermission(): Promise<boolean> {
        if (!browser.permissions?.request) return false;
        return browser.permissions.request({ permissions: ['bookmarks'] });
      },
      async getTree(): Promise<BookmarkNode[]> {
        if (!browser.bookmarks?.getTree) {
          throw new Error('BOOKMARKS_UNAVAILABLE');
        }
        const tree = await browser.bookmarks.getTree();
        return tree.map((node) => mapBookmarkNode(node));
      },
    },
    locks: createLockAdapter(),
  };
}
