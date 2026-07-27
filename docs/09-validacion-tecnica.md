# BarPOS — Validación Técnica previa al Sprint 0

Revisión de la arquitectura contra el estado real del ecosistema antes de escribir código.
Se listan sólo los puntos donde **hubo que cambiar algo**. Lo no mencionado se confirma.

---

## ✅ Confirmado sin cambios

Arquitectura hexagonal con el core agnóstico · lógica en el proceso main · estructura
feature-first · IPC tipado con Zod y middlewares · dinero en enteros · ventas inmutables ·
UUIDv7 · outbox · CQRS-lite para lecturas · cola de impresión persistida · SQLite en WAL.

---

## 🔄 CAMBIO 1 — ADR-002 se simplifica: Prisma 7 ya es Rust-free

**Hallazgo.** El diseño asumía Prisma 6 con los preview features `driverAdapters` +
`queryCompiler`. **Prisma 7 (v7.9.1, actual) los hizo GA y obligatorios:**

- El cliente Rust-free es el **default**. Ya no hay motor de query en Rust que empaquetar.
- Los driver adapters son **obligatorios**: `new PrismaClient()` sin adapter lanza error.
- El generador pasó a `prisma-client` y **`output` es obligatorio**.
- La configuración del CLI se mueve a `prisma.config.ts`.
- El cliente se distribuye como **ESM**.

**Impacto: el riesgo R-01 baja de exposición 20 a 8.** El problema que más miedo daba
—empaquetar binarios del engine por plataforma— simplemente dejó de existir. Ya no hacen
falta preview features, y por lo tanto desaparece la fragilidad que justificaba fijar la
versión con tanto celo.

**Se mantiene** el migrador propio (el CLI de Prisma sigue sin existir en la máquina del
cliente) y el Plan B a Kysely (ahora aún más barato, porque el adapter ya es
`better-sqlite3` puro).

---

## 🆕 CAMBIO 2 — ADR-016: formato de módulos (ESM/CJS por bundle)

Prisma 7 es ESM-only, lo que obliga a `"type": "module"`. Pero **un preload con
`sandbox: true` debe ser CommonJS**: Electron no soporta ESM en preloads sandboxeados.

Decisión, un formato distinto por bundle:

| Bundle   | Formato | Salida                  | Motivo                                                         |
| -------- | ------- | ----------------------- | -------------------------------------------------------------- |
| main     | **ESM** | `out/main/index.js`     | Prisma 7 es ESM-only. Electron ≥ 28 soporta ESM en main        |
| preload  | **CJS** | `out/preload/index.cjs` | Requisito de `sandbox: true`. Innegociable: la seguridad manda |
| renderer | ESM     | `out/renderer/`         | Bundle de Vite, siempre ESM                                    |

No es una inconsistencia: es la consecuencia correcta de priorizar el sandbox del renderer.
Queda documentado para que nadie lo "arregle" más adelante.

---

## 🔄 CAMBIO 3 — ADR-008 corregido: logger propio en vez de `pino`

**Hallazgo.** El ADR original elegía `pino` + `pino-roll`. En Electron empaquetado, los
transports de pino corren en un **worker thread que carga un archivo por ruta** — y esa ruta
queda dentro del `app.asar`, que no es un filesystem real. Es una fuente conocida de fallas
que aparecen **sólo en producción**, nunca en desarrollo. Exactamente el peor tipo de bug.

**Decisión.** Logger propio, ~150 líneas, sin dependencias: JSON por línea, rotación diaria
y por tamaño, retención configurable, redacción automática de campos sensibles (`pin`,
`pinHash`, `signature`, `password`), escritura en append sin bloquear el hilo.

**Justificación.** El costo de mantener 150 líneas triviales es menor que el costo de
depurar un worker que no arranca dentro de un asar en la PC de un cliente a 800 km. Cuando
una dependencia resuelve un problema que no tenemos y agrega uno que sí importa, la
dependencia sobra.

---

## 🆕 CAMBIO 4 — ADR-017: el cliente Prisma no sale de `infrastructure`

**Hallazgo.** Con `output` obligatorio, el cliente generado es una carpeta del repo. Es
tentador importarlo desde cualquier lado. Eso destruiría la regla de dependencia.

**Decisión.**

- Se genera en `src/core/shared/infrastructure/prisma/generated/` (ignorado por git).
- **Sólo** los archivos `*.repository.ts` y `*.mapper.ts` pueden importarlo.
- Se hace cumplir con una regla `no-restricted-imports` de ESLint que **rompe el build**.
- El dominio y los casos de uso no saben que Prisma existe.

---

## 🔄 CAMBIO 5 — El `.wasm` del compilador de queries debe desempaquetarse

El cliente Rust-free compila las queries con un módulo **WebAssembly**. Es un archivo, no un
binario por plataforma (buena noticia: es portable). Pero igual hay que sacarlo del `asar`,
igual que el `.node` de `better-sqlite3`.

```jsonc
"asarUnpack": ["**/*.node", "**/*.wasm", "**/generated/prisma/**"]
```

Se verifica en el Sprint 0 con el instalador real. Es precisamente lo que el spike existe
para descubrir.

---

## 🔄 CAMBIO 6 — Fronteras de arquitectura verificadas por lint desde el día 1

`eslint-plugin-boundaries` es potente pero pesado de configurar y frágil ante refactors. Se
lo reemplaza por reglas nativas `no-restricted-imports` con patrones por directorio: menos
piezas móviles, mismo efecto, cero dependencias extra.

Reglas activas:

| Desde                                 | No puede importar                                                         |
| ------------------------------------- | ------------------------------------------------------------------------- |
| `core/**/domain/**`                   | `electron`, `react`, `@prisma/*`, `*/infrastructure/*`, `*/application/*` |
| `core/**/application/**`              | `electron`, `react`, `*/infrastructure/*`                                 |
| `core/**`                             | `electron`, `react`, `@mantine/*`                                         |
| `renderer/**`                         | `electron`, `node:*`, `core/**/infrastructure/**`                         |
| todo salvo `infrastructure/prisma/**` | el cliente Prisma generado                                                |

**La arquitectura que no está verificada por una herramienta es una sugerencia.**

---

## 🔄 CAMBIO 7 — Ajuste de alcance del Sprint 0

El Sprint 0 original incluía "estructura feature-first" como entregable. Se precisa: en el
Sprint 0 se crean **los directorios y el kernel compartido**, no features vacías. Crear
carpetas de features sin contenido genera ruido y falsa sensación de avance. Las features
nacen cuando se implementan, en su sprint.

Se **agrega** al Sprint 0, porque es donde corresponde y es barato ahora:

- Pantalla de **diagnóstico del sistema** que prueba el plumbing completo de punta a punta
  (IPC → caso de uso → SQLite → respuesta tipada). Es el criterio de salida hecho visible.
- Manejo de **instancia única** y detección de base bloqueada.
- Apagado ordenado (`graceful shutdown`) que cierra SQLite correctamente.

---

## Resumen de riesgos, actualizado

| Riesgo                    | Antes | Ahora | Motivo                                                     |
| ------------------------- | ----- | ----- | ---------------------------------------------------------- |
| R-01 Prisma/Electron      | 20    | **8** | Prisma 7 eliminó el motor Rust                             |
| R-04 Nativos tras upgrade | 12    | 12    | Sin cambios: `better-sqlite3` sigue siendo nativo          |
| Nuevo: ESM/CJS mixto      | —     | 6     | Mitigado con ADR-016 y verificado en el build del Sprint 0 |
