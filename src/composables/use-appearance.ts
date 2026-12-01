import { onScopeDispose, watchEffect } from 'vue';
import { usePreferredDark, usePreferredReducedMotion } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { resolveLocale } from '@/i18n';
import { usePlatform } from '@/platform';
import { useWorkspace } from '@/stores/workspace';
export function useAppearance() {
  const store = useWorkspace(),
    platform = usePlatform(),
    dark = usePreferredDark(),
    motion = usePreferredReducedMotion(),
    { locale } = useI18n();
  const root = document.documentElement;
  let hasAppliedPreferences = false;
  let transitionTimer: ReturnType<typeof setTimeout> | undefined;
  function finishTransition() {
    clearTimeout(transitionTimer);
    delete root.dataset.themeTransition;
  }
  onScopeDispose(finishTransition);
  // AI modified: animate changes after hydration, including system changes and reversals mid-fade.
  watchEffect(() => {
    if (!store.ready) return;
    const prefs = store.workspace.preferences;
    const theme = prefs.theme === 'system' ? (dark.value ? 'dark' : 'light') : prefs.theme;
    const isReduced =
      prefs.reducedMotion === 'on' ||
      (prefs.reducedMotion === 'system' && motion.value === 'reduce');
    if (isReduced) finishTransition();
    else if (hasAppliedPreferences && root.dataset.theme !== theme) {
      clearTimeout(transitionTimer);
      root.dataset.themeTransition = 'true';
      transitionTimer = setTimeout(finishTransition, 650);
    }
    root.dataset.reducedMotion = String(isReduced);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    hasAppliedPreferences = true;
    locale.value = resolveLocale(prefs.locale);
    root.lang = locale.value;
    platform.runtime.syncBootMirror('locale', prefs.locale);
    platform.runtime.syncBootMirror('theme', prefs.theme);
    platform.runtime.syncBootMirror('reduced-motion', prefs.reducedMotion);
  });
  return dark;
}
