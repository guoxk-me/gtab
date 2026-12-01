import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import { createSharedVitePlugins, sharedDefine, sharedResolveAlias } from './vite.shared.ts';

export default defineConfig({
  define: sharedDefine,
  resolve: {
    alias: sharedResolveAlias,
  },
  plugins: [vue(), ...createSharedVitePlugins()],
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
