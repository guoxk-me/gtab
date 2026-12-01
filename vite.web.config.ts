import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { createSharedVitePlugins, sharedDefine, sharedResolveAlias } from './vite.shared.ts';

export default defineConfig({
  define: sharedDefine,
  resolve: {
    alias: sharedResolveAlias,
  },
  plugins: [vue(), ...createSharedVitePlugins()],
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
  },
});
