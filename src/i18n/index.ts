import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import zhCN from './locales/zh-CN.json';

export type SupportedLocale = 'zh-CN' | 'en';
export type LocalePreference = 'system' | SupportedLocale;

export function resolveLocale(preference: LocalePreference = 'system'): SupportedLocale {
  if (preference === 'zh-CN' || preference === 'en') {
    return preference;
  }
  const browserLang = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en';
  return browserLang.startsWith('zh') ? 'zh-CN' : 'en';
}

export function createGtabI18n(preference?: LocalePreference) {
  // AI modified: retain the boot script's language until asynchronous preferences are available.
  const root = typeof document === 'undefined' ? undefined : document.documentElement;
  const bootLocale = root?.dataset.theme ? root.lang : undefined;
  const initialLocale = resolveLocale(
    preference ?? (bootLocale === 'zh-CN' || bootLocale === 'en' ? bootLocale : 'system'),
  );

  if (typeof document !== 'undefined') {
    document.documentElement.lang = initialLocale;
  }

  return createI18n({
    legacy: false,
    locale: initialLocale,
    fallbackLocale: 'en',
    messages: {
      'zh-CN': zhCN,
      en,
    },
  });
}
