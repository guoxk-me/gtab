import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite';
import Icons from 'unplugin-icons/vite';
import type { PluginOption } from 'vite';

const rootDir = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8')) as {
  version: string;
};

export const sharedResolveAlias = {
  '@': resolve(rootDir, 'src'),
};

export const sharedDefine = {
  __APP_VERSION__: JSON.stringify(pkg.version),
};

export function createSharedVitePlugins(): PluginOption[] {
  return [
    Icons({
      compiler: 'vue3',
      autoInstall: false,
    }),
    VueI18nPlugin({
      include: resolve(rootDir, 'src/i18n/locales/**'),
      // AI modified: the app uses the translation composable, so omit unused global components from first paint.
      fullInstall: false,
      // AI modified: both local catalogs are precompiled, including the new shortcut descriptions.
      dropMessageCompiler: true,
      strictMessage: true,
    }),
  ];
}
