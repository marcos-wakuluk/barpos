import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

/**
 * La arquitectura que no esta verificada por una herramienta es una sugerencia (ADR-019).
 * Las reglas de frontera de abajo rompen el build ante una violacion.
 */

const FORBIDDEN_IN_DOMAIN = [
  { group: ['electron', 'electron/*'], message: 'El dominio no conoce Electron.' },
  {
    group: ['react', 'react-dom', 'react/*', '@mantine/*'],
    message: 'El dominio no conoce la UI.',
  },
  { group: ['@prisma/*', '**/prisma/generated/**'], message: 'El dominio no conoce el ORM.' },
  { group: ['**/infrastructure/**'], message: 'El dominio no depende de la infraestructura.' },
  { group: ['**/application/**'], message: 'El dominio no depende de la capa de aplicacion.' },
];

const FORBIDDEN_IN_APPLICATION = [
  { group: ['electron', 'electron/*'], message: 'Los casos de uso no conocen Electron.' },
  { group: ['react', 'react-dom', '@mantine/*'], message: 'Los casos de uso no conocen la UI.' },
  { group: ['@prisma/*', '**/prisma/generated/**'], message: 'Usa el puerto, no el ORM.' },
  { group: ['**/infrastructure/**'], message: 'Depende del puerto, no de la implementacion.' },
];

export default tseslint.config(
  {
    ignores: [
      'out/**',
      'dist/**',
      'release/**',
      'coverage/**',
      'node_modules/**',
      'src/core/shared/infrastructure/prisma/generated/**',
      'prisma/migrations/**',
      'src/core/shared/infrastructure/prisma/migrations.generated.ts',
      '*.config.js',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        // Proyectos explicitos y no `projectService`: el tsconfig.json raiz esta
        // vacio a proposito, asi que el descubrimiento automatico no encontraria
        // nada y las reglas con informacion de tipos se apagarian en silencio.
        project: ['./tsconfig.node.json', './tsconfig.web.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // ---- Clean Code, verificado ----
      'max-lines': ['error', { max: 220, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      'max-depth': ['error', 3],
      complexity: ['error', 12],
      'no-console': 'error',
      'no-nested-ternary': 'error',
      // `x == null` cubre null y undefined a la vez: es idiomatico y TS lo estrecha bien.
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      curly: ['error', 'all'],

      // ---- TypeScript ----
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowBoolean: true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },

  // ---- Frontera: dominio ----
  {
    files: ['src/core/**/domain/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: FORBIDDEN_IN_DOMAIN }] },
  },

  // ---- Frontera: aplicacion ----
  {
    files: ['src/core/**/application/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: FORBIDDEN_IN_APPLICATION }] },
  },

  // ---- Frontera: el core entero ignora Electron y React ----
  {
    files: ['src/core/**/*.ts'],
    ignores: ['src/core/**/infrastructure/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['electron', 'electron/*'], message: 'El core no conoce Electron.' },
            { group: ['react', 'react-dom', '@mantine/*'], message: 'El core no conoce la UI.' },
          ],
        },
      ],
    },
  },

  // ---- Frontera: solo la capa Prisma puede importar el cliente generado (ADR-017) ----
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    ignores: ['src/core/shared/infrastructure/prisma/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/prisma/generated/**', '@prisma/client', '@prisma/adapter-*'],
              message: 'El cliente Prisma solo se importa desde infrastructure/prisma (ADR-017).',
            },
          ],
        },
      ],
    },
  },

  // ---- Renderer ----
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['electron', 'electron/*'],
              message: 'El renderer usa el bridge del preload.',
            },
            { group: ['node:*', 'fs', 'path'], message: 'El renderer no tiene acceso a Node.' },
            {
              group: ['@core/*', '**/src/core/**', '../../../core/**'],
              message: 'El renderer solo importa desde @contracts.',
            },
          ],
        },
      ],
    },
  },

  // ---- Main y preload ----
  {
    files: ['src/main/**/*.ts', 'src/preload/**/*.ts'],
    languageOptions: { globals: globals.node },
  },

  // ---- Tests y scripts: reglas relajadas donde no aportan ----
  {
    files: [
      '**/*.spec.ts',
      '**/*.test.ts',
      '**/testing/**/*.ts',
      'tests/**/*.ts',
      'scripts/**/*.ts',
    ],
    languageOptions: { globals: globals.node },
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'max-params': 'off',
      'no-console': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      // `it('x', () => expect(a).toBe(b))` es el idioma normal de un test.
      // Obligar a poner llaves no aporta nada y ensucia la lectura.
      '@typescript-eslint/no-confusing-void-expression': 'off',
    },
  },

  // Los tests E2E arrancan Electron real: los tipos de Playwright no se resuelven
  // dentro del proyecto de TypeScript del main. Playwright los verifica por su cuenta.
  {
    files: ['tests/e2e/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },

  {
    files: ['*.config.ts', 'prisma.config.ts', 'scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  /**
   * JSX es declarativo: la longitud de un componente describe estructura visual,
   * no complejidad. Un limite de 60 lineas obligaria a partir componentes por
   * una razon que no aporta nada a la legibilidad. La complejidad real se sigue
   * controlando con `complexity`, `max-depth` y el limite de lineas por archivo.
   */
  {
    files: ['**/*.tsx'],
    rules: {
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
    },
  },

  prettier,
);
