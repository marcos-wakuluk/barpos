import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

const r = (p: string): string => resolve(__dirname, p);

/**
 * Un formato de modulo por bundle (ADR-016):
 *  - main     -> ESM  (Prisma 7 es ESM-only)
 *  - preload  -> CJS  (requisito de sandbox: true)
 *  - renderer -> ESM  (bundle de Vite)
 */
export default defineConfig({
  main: {
    resolve: {
      alias: {
        '@core': r('src/core'),
        '@contracts': r('src/shared-contracts'),
        '@main': r('src/main'),
      },
    },
    build: {
      // Reemplaza a externalizeDepsPlugin, deprecado en electron-vite 5.
      externalizeDeps: true,
      rollupOptions: {
        input: { index: r('src/main/index.ts') },
        output: { format: 'es', entryFileNames: '[name].js' },
      },
    },
  },

  preload: {
    resolve: {
      alias: { '@contracts': r('src/shared-contracts') },
    },
    build: {
      externalizeDeps: true,
      rollupOptions: {
        input: { index: r('src/preload/index.ts') },
        // CJS obligatorio: Electron no soporta ESM en preloads sandboxeados.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },

  renderer: {
    root: r('src/renderer'),
    plugins: [react()],
    resolve: {
      alias: {
        '@renderer': r('src/renderer/src'),
        '@contracts': r('src/shared-contracts'),
      },
    },
    build: {
      rollupOptions: { input: { index: r('src/renderer/index.html') } },
    },
  },
});
