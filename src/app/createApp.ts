import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from '@/App.vue';
import { createGtabI18n } from '@/i18n';
import { PLATFORM_KEY, type PlatformAdapter } from '@/platform';
import '@/styles/base.css';

export function createGtabApp(platform: PlatformAdapter) {
  const app = createApp(App);
  const pinia = createPinia();
  const i18n = createGtabI18n();

  app.use(pinia);
  app.use(i18n);
  app.provide(PLATFORM_KEY, platform);

  return { app, pinia, i18n };
}
