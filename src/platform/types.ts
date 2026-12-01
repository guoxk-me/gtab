export type PlatformKind = 'extension' | 'web';

export type BootMirrorKey = 'theme' | 'reduced-motion' | 'locale';

export interface StorageAdapter {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  watch<T>(key: string, callback: (newValue: T | null, oldValue: T | null) => void): () => void;
}

export interface BookmarkNode {
  id: string;
  title: string;
  url?: string;
  children?: BookmarkNode[];
}

export interface BookmarksAdapter {
  isSupported(): boolean;
  hasPermission(): Promise<boolean>;
  /**
   * Must be invoked synchronously inside a user gesture handler (e.g. click)
   * without awaiting async work beforehand, as required by Firefox.
   */
  requestPermission(): Promise<boolean>;
  getTree(): Promise<BookmarkNode[]>;
}

export interface RuntimeAdapter {
  readonly kind: PlatformKind;
  readonly version: string;
  syncBootMirror(key: BootMirrorKey, value: string): void;
}

export interface LockAdapter {
  withLock<T>(name: string, task: () => Promise<T>): Promise<T>;
}

export interface PlatformAdapter {
  readonly runtime: RuntimeAdapter;
  readonly storage: StorageAdapter;
  readonly bookmarks: BookmarksAdapter;
  readonly locks: LockAdapter;
}
