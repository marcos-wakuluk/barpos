import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const r = (p: string): string => resolve(__dirname, p);

export default defineConfig({
  resolve: {
    alias: {
      '@core': r('src/core'),
      '@contracts': r('src/shared-contracts'),
      '@main': r('src/main'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.{spec,test}.ts', 'tests/unit/**/*.{spec,test}.ts'],
    exclude: ['tests/e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/core/**/domain/**', 'src/core/**/application/**'],
      exclude: ['**/*.spec.ts', '**/index.ts', '**/ports/**'],
      // El riesgo vive en el dominio y los casos de uso. Ahi se exige cobertura.
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
  },
});
