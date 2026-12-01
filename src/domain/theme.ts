import type { Slices } from './model';

type ThemePreference = Slices['preferences']['theme'];

// AI modified: leaving system mode starts with the opposite sky so the first click is visible.
export function nextThemePreference(
  current: ThemePreference,
  isSystemDark: boolean,
): ThemePreference {
  const systemTheme = isSystemDark ? 'dark' : 'light';
  if (current === systemTheme) return 'system';
  if (current === 'system') return isSystemDark ? 'light' : 'dark';
  return systemTheme;
}
