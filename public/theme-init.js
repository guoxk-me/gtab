// Synchronous first-paint bootstrap (external script for MV3 CSP compatibility).
// Reads lightweight mirrors in localStorage to prevent theme/language flash before async storage loads.
(() => {
  const root = document.documentElement;
  try {
    const theme = localStorage.getItem('gtab:boot:theme') || 'system';
    const resolvedTheme =
      theme === 'dark' || theme === 'light'
        ? theme
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    const reducedMotion = localStorage.getItem('gtab:boot:reduced-motion') || 'system';
    const isReduced =
      reducedMotion === 'on' ||
      (reducedMotion === 'system' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    root.dataset.reducedMotion = isReduced ? 'true' : 'false';

    const locale = localStorage.getItem('gtab:boot:locale');
    if (locale === 'zh-CN' || locale === 'en') {
      root.lang = locale;
    } else {
      root.lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    }
  } catch {
    // Ignore when browser blocks localStorage; app will fall back to CSS prefers-color-scheme.
  }
})();
