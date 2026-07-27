# Sprint 0 — Cierre

Objetivo del sprint: **eliminar el riesgo R-01 antes de invertir en funcionalidades.**

## Entregado

| Item                                                       | Estado | Donde                                                   |
| ---------------------------------------------------------- | ------ | ------------------------------------------------------- |
| Monorepo, TS estricto, `electron-vite`                     | ✅     | `package.json`, `tsconfig.*`, `electron.vite.config.ts` |
| ESLint 9 flat + reglas de frontera                         | ✅     | `eslint.config.js`                                      |
| Prettier, Husky, lint-staged                               | ✅     | `.prettierrc.json`, `.husky/`                           |
| Aliases (`@core`, `@contracts`, `@main`, `@renderer`)      | ✅     | tsconfigs + vite + vitest                               |
| Variables de entorno                                       | ✅     | `.env.example`, `scripts/setup-env.ts`                  |
| Kernel: `Result`, `Money`, errores, `Clock`, `IdGenerator` | ✅     | `src/core/shared/kernel`, `domain`                      |
| Sistema de configuracion tipado con escritura atomica      | ✅     | `infrastructure/config`                                 |
| Sistema de logs con rotacion y redaccion                   | ✅     | `infrastructure/logging`                                |
| Prisma 7 + SQLite + PRAGMAs de produccion                  | ✅     | `infrastructure/prisma`                                 |
| Migrador propio con checksum y backup previo               | ✅     | `migration-runner.ts`                                   |
| Migracion inicial (21 tablas, 31 indices)                  | ✅     | `prisma/migrations/20260727000000_init`                 |
| IPC tipado de punta a punta + eventos push                 | ✅     | `shared-contracts/ipc`, `main/ipc`, `preload`           |
| Preload sandboxeado sin dependencias                       | ✅     | `src/preload/index.ts`                                  |
| Shell de UI + pantalla de diagnostico                      | ✅     | `src/renderer`                                          |
| `electron-builder` + NSIS + CI en `windows-latest`         | ✅     | `electron-builder.yml`, `.github/workflows/ci.yml`      |
| Instancia unica y apagado ordenado                         | ✅     | `src/main/index.ts`                                     |

## Verificado con ejecucion real

```
Test Files  11 passed (11)
     Tests  87 passed (87)
```

- **Money**: 22 casos. Rechaza decimales, overflow y mezcla de monedas.
- **Migrador**: 12 casos contra SQLite real. Idempotencia, rollback total ante fallo a mitad
  de camino, deteccion de migracion adulterada, backup previo verificado releyendo los datos.
- **Esquema**: 10 casos. 21 tablas exactas, indices de reporte presentes, claves foraneas que
  rechazan huerfanos de verdad, unicidad de `clientRequestId`, y **ninguna columna de dinero
  en punto flotante**.
- **Config**: 7 casos. Un archivo corrupto o con tipos invalidos no impide arrancar.
- **Typecheck** de `core/` + `shared-contracts/` con `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes` y `strict`: **sin errores**.

## Bug real que atraparon los tests

Zod 4 cambio la semantica de `.default()`: ahora toma el valor de **salida** y no lo parsea.
`z.object({...}).default({})` sobre un objeto anidado devolvia `{}` literal, perdiendo todos
los defaults internos. En produccion eso habria sido un `config.database` indefinido y una
caida en el arranque, en la PC del cliente. La correccion es `.prefault({})`.

## Pendiente de verificar en una maquina con internet

El entorno donde se genero este codigo no tiene acceso a `binaries.prisma.sh` ni a las
descargas de Electron, asi que estos pasos quedan para la primera corrida real (los cubre el
workflow de CI):

1. `npx prisma generate` — genera el cliente. **Requisito para que la app arranque.**
2. `npm run dev` — la app levanta y la pantalla de diagnostico responde.
3. `npm run test:e2e` — la suite Playwright contra el binario real.
4. `npm run build:win` — el instalador NSIS.
5. Confirmar que `prisma migrate dev` no detecta deriva contra la migracion inicial
   (ver `prisma/migrations/README.md`).

## Criterio de salida

El Sprint 0 se da por cerrado cuando el punto 4 produzca un `.exe` que, instalado en un
Windows limpio, abra, cree la base, aplique las migraciones y pase el autodiagnostico de la
pantalla de estado. Los puntos 1 a 3 son requisito previo.

## Primeros pasos en una maquina nueva

```bash
npm install          # instala y corre postinstall (rebuild de nativos + prisma generate)
npm run setup        # crea .env, embebe migraciones, genera el cliente
npm run dev          # levanta la aplicacion
npm run verify       # formato + lint + tipos + tests
npm run build:win    # instalador NSIS (requiere Windows)
```
