import { writeBootMirror } from './bootMirror';
import { createLockAdapter } from './locks';
import type { PlatformAdapter } from './types';

const STORAGE_PREFIX = 'gtab:v1:';

function safeParse<T>(raw: string | null): T | null {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function createWebPlatform(): PlatformAdapter {
  return {
    runtime: {
      kind: 'web',
      version: __APP_VERSION__,
      syncBootMirror: writeBootMirror,
    },
    storage: {
      async get<T>(key: string): Promise<T | null> {
        // AI modified: distinguish malformed saved JSON from a first launch.
        const stored = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
        return stored === null ? null : (JSON.parse(stored) as T);
      },
      async set<T>(key: string, value: T): Promise<void> {
        localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
      },
      async remove(key: string): Promise<void> {
        localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      },
      watch<T>(
        key: string,
        callback: (newValue: T | null, oldValue: T | null) => void,
      ): () => void {
        const fullKey = `${STORAGE_PREFIX}${key}`;
        const onStorage = (event: StorageEvent) => {
          if (event.storageArea !== localStorage || event.key !== fullKey) return;
          callback(safeParse<T>(event.newValue), safeParse<T>(event.oldValue));
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
      },
    },
    bookmarks: {
      isSupported: () => false,
      hasPermission: async () => false,
      requestPermission: async () => false,
      getTree: async () => {
        throw new Error('BOOKMARKS_UNSUPPORTED');
      },
    },
    locks: createLockAdapter(),
  };
}
