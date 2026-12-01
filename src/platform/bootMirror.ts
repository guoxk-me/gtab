import type { BootMirrorKey } from './types';

export function writeBootMirror(key: BootMirrorKey, value: string): void {
  try {
    localStorage.setItem(`gtab:boot:${key}`, value);
  } catch {
    // Ignore when localStorage is blocked or full.
  }
}
