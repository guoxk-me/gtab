import { inject, type InjectionKey } from 'vue';
import type { PlatformAdapter } from './types';

export const PLATFORM_KEY: InjectionKey<PlatformAdapter> = Symbol('gtab-platform');

export function usePlatform(): PlatformAdapter {
  const platform = inject(PLATFORM_KEY);
  if (!platform) {
    throw new Error('PlatformAdapter is not provided. Did you mount via createGtabApp()?');
  }
  return platform;
}

export type { BookmarkNode, BootMirrorKey, PlatformAdapter, PlatformKind } from './types';
