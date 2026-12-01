import { describe, expect, it } from 'vitest';
import { nextThemePreference } from '@/domain/theme';

describe('theme preference', () => {
  for (const [isSystemDark, cycle] of [
    [false, ['system', 'dark', 'light']],
    [true, ['system', 'light', 'dark']],
  ] as const) {
    it.each(cycle)(
      `cycles from %s when the system is ${isSystemDark ? 'dark' : 'light'}`,
      (start) => {
        let mode = start;
        const startIndex = cycle.indexOf(start);
        for (let click = 1; click <= 3; click++) {
          mode = nextThemePreference(mode, isSystemDark);
          expect(mode).toBe(cycle[(startIndex + click) % cycle.length]);
        }
      },
    );
  }
});
