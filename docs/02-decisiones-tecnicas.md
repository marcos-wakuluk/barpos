# BarPOS — Decisiones Técnicas (ADRs)

Formato: contexto → decisión → consecuencias. Las decisiones marcadas 🔴 son las de mayor
riesgo y las que más discusión merecen.

---

## ADR-001 · Toda la lógica en el proceso main

**Contexto.** Electron permite poner lógica en el renderer con `nodeIntegration`. Es el
camino rápido y el más común en tutoriales.

**Decisión.** El renderer se ejecuta con `contextIsolation: true`, `nodeIntegration: false`,
`sandbox: true`. Cero lógica de negocio, cero acceso a Node.

**Consecuencias.** (+) Seguridad real, un solo escritor sobre SQLite, core reutilizable en un
servidor. (−) Todo dato pasa por IPC serializado; hay que diseñar los DTOs con cuidado para
no hacer chatty IPC. Se mitiga con un snapshot inicial del catálogo cacheado en Zustand.

---

## ADR-002 · Prisma 7 con driver adapter `better-sqlite3`

> **Revisado el 2026-07-27** tras la validación técnica (doc 09). Prisma 7 volvió esta
> decisión mucho más simple de lo previsto: ya no hacen falta preview features.

**Contexto.** El empaquetado clásico de Prisma en Electron era doloroso: había que shippear
el binario del query engine de Rust por arquitectura, y `prisma migrate deploy` requiere el
CLI, que no existe en la máquina del cliente.

**Decisión.** Prisma **7**, donde el cliente Rust-free es el default y los driver adapters
son obligatorios. Se usa `@prisma/adapter-better-sqlite3`: un único módulo nativo, que
`electron-builder` recompila con `@electron/rebuild`, más un compilador de queries en WASM
(portable, sin variantes por plataforma).

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/core/shared/infrastructure/prisma/generated"
}
```

Consecuencias adicionales de Prisma 7, todas asumidas: `"type": "module"` (ver ADR-016),
`prisma.config.ts` como configuración del CLI, y `output` obligatorio (ver ADR-017).

**Migraciones en la máquina del cliente.** Se embeben los `.sql` generados por
`prisma migrate dev` como assets y se aplican con un **migrador propio** (~80 líneas: tabla
`_migrations`, aplicar en orden dentro de transacción, checksum SHA-256 por archivo,
backup automático previo). No se depende del CLI de Prisma en runtime.

**Consecuencias.** (+) Un solo módulo nativo, empaquetado limpio, sin binarios por
plataforma. (−) El CLI de Prisma **sí** necesita descargar un motor de esquema para
`migrate` y `generate`: es un requisito de la máquina de desarrollo, nunca de la del cliente.

**Plan B (documentado y barato).** Si Prisma Client resulta un problema, se lo reemplaza por
**Kysely** sobre el mismo `better-sqlite3`, conservando el schema `.prisma` sólo como fuente
de verdad para migraciones y tipos. El cambio queda **contenido en los repositorios de
`infrastructure/`** — el dominio y los casos de uso no se tocan. Esa es exactamente la razón
por la que existen los puertos.

---

## ADR-003 · `better-sqlite3` como driver — _matizado por ADR-020_

**Contexto.** Un driver asíncrono agrega saltos del event loop y complejidad transaccional.

**Decisión.** `better-sqlite3` como driver del adapter de Prisma, en el proceso main.

> **Matiz aplicado en el Sprint 0 (ADR-020):** la API de Prisma es asincrónica, así que el
> beneficio de "transacciones sincrónicas" no se materializa. Lo que sí se conserva —y era
> lo que de verdad importaba— es cero I/O de red, un único escritor y atomicidad real.

**Consecuencias.** (+) Sin I/O de red, p99 muy bajo. (−) Una query lenta bloquea el main process. Se mitiga con: (a) índices correctos,
(b) todo reporte pesado y todo backup ejecutado en un `utilityProcess` separado, (c) un
presupuesto de 5 ms por query con warning en el log si se supera.

---

## ADR-004 · UUIDv7 como clave primaria

**Contexto.** Autoincremental es más compacto, pero rompe en cuanto hay dos orígenes de datos.

**Decisión.** `TEXT` con UUIDv7 en todas las tablas de negocio.

**Consecuencias.** (+) Sync y multi-sucursal sin migración; ordenable por tiempo (a diferencia
de UUIDv4), lo que preserva la localidad del índice B-tree. (−) 36 bytes vs 8. Irrelevante en
volúmenes de cientos de miles de filas.

> Se agrega además un `saleNumber` entero secuencial **por sesión de caja** para uso humano
> ("Ticket #145"). El ID técnico y el número humano son cosas distintas.

---

## ADR-005 · Dinero en enteros

**Decisión.** Todo importe es `Int` (centavos) + VO `Money`. Prohibido `Float` en el schema.
Prohibido operar montos fuera de `Money` (lint rule propia).

---

## ADR-006 · Ventas inmutables; la anulación es un registro nuevo

**Contexto.** Permitir `UPDATE` o `DELETE` sobre una venta destruye la auditoría — que es
justamente lo que el dueño del boliche compra.

**Decisión.** `sales` es append-only. Anular genera una venta de tipo `VOID` que referencia
la original, con motivo y usuario autorizante obligatorios. El total del turno es siempre
`SUM` sobre el libro completo.

**Consecuencias.** (+) Auditoría real, replicación trivial, reportes reproducibles. (−) Los
reportes deben filtrar/compensar anuladas explícitamente. Se encapsula en las vistas de lectura.

---

## ADR-007 · Autenticación por PIN, hasheado con scrypt

> **Revisado en el Sprint 1.** La decisión original era Argon2id vía `@node-rs/argon2`.

**Contexto.** Un cajero no va a tipear una contraseña de 12 caracteres a las 3 AM.

**Decisión.** PIN numérico de 4–6 dígitos por usuario, hasheado con **scrypt de
`node:crypto`**. Bloqueo progresivo: cada 5 intentos fallidos, 5 s → 30 s → 5 min → 15 min.

**Por qué scrypt y no Argon2id.** Argon2id es el mejor KDF en abstracto, pero implica **otro
módulo nativo** que hay que recompilar con cada versión de Electron (riesgo R-04) y
`asarUnpack`ear. Con un PIN de 4 a 6 dígitos el espacio de búsqueda ya es pequeño: la defensa
efectiva no es la dureza del KDF sino el bloqueo progresivo. Cambiar el costo por intento de
50 ms a 100 ms no mueve la aguja; eliminar un módulo nativo del empaquetado sí.

**Reversible sin costo.** El hash lleva versión y parámetros (`v1$scrypt$16384$8$1$…`) y el
puerto expone `needsRehash`. Migrar a Argon2id mañana es agregar una implementación y dejar
que los hashes se regeneren solos en el próximo login de cada usuario.

**Consecuencias.** Cero módulos nativos para autenticación. El rol `ADMIN` exige PIN de 6
dígitos. Se rechazan PIN triviales (todos iguales, secuencias). El PIN del administrador
inicial es **aleatorio por instalación**: no se shippea una credencial de fábrica.

---

## ADR-008 · Impresión: ESC/POS crudo, con cola persistente

**Contexto.** Imprimir HTML por el driver de Windows es lento (segundos) e inconsistente. Los
tickets de barra son texto plano: ESC/POS crudo es el camino correcto.

**Decisión.** Generador propio de buffers ESC/POS (es un protocolo simple y bien documentado;
una dependencia externa acá agrega más riesgo que valor). Transportes intercambiables detrás
del puerto `TicketPrinter`:

- **Windows spooler (RAW)** — el más compatible, vía el driver instalado.
- **USB/Serie directo** — menor latencia, requiere configuración.
- **Red TCP:9100** — el estándar de facto para impresoras Ethernet.
- **Nulo / archivo** — para desarrollo y para el modo "sin impresora".

Toda impresión pasa por una **cola persistida en SQLite** con reintentos y backoff. Se
soportan 58 mm (32 col) y 80 mm (48 col) mediante un modelo de layout por columnas.

**Consecuencias.** (+) Ticket en < 300 ms, funciona con impresoras chinas genéricas, la falla
de impresora nunca pierde una venta. (−) Hay que mantener el generador ESC/POS y un catálogo
de perfiles por marca. Se mitiga con un **test de impresión** en Ajustes y perfiles
preconfigurados (Epson, Star, Xprinter, 3nStar, genérico).

---

## ADR-009 · Zustand para estado efímero de UI; sin cache de servidor duplicada

**Decisión.** Zustand mantiene: catálogo cargado, ticket en curso, sesión de caja actual,
usuario. Es estado **de sesión**, no cache de datos remotos. Un hook `useIpcQuery` fino
maneja carga/error/refetch para las lecturas puntuales.

**Consecuencias.** Se evita la sobre-ingeniería de TanStack Query en un contexto donde el
"servidor" está a 1 ms de distancia y notifica cambios por push (eventos IPC).

---

## ADR-010 · Vite + `electron-vite`

**Decisión.** `electron-vite` para orquestar los tres bundles (main / preload / renderer) con
HMR en el renderer y reinicio en caliente del main.

---

## ADR-011 · Testing: pirámide, no cobertura ciega

| Nivel       | Herramienta                         | Alcance                                          | Meta                                          |
| ----------- | ----------------------------------- | ------------------------------------------------ | --------------------------------------------- |
| Unitario    | Vitest                              | Dominio y casos de uso, con dobles en memoria    | **≥ 90%** en `core/**/domain` y `application` |
| Integración | Vitest + SQLite en archivo temporal | Repositorios, migraciones, generador ESC/POS     | Camino feliz + bordes                         |
| E2E         | Playwright (`_electron`)            | Login → abrir caja → 20 ventas → anular → cerrar | Los 5 flujos críticos                         |
| Carga       | Script propio                       | 200.000 ventas, medir p50/p95/p99                | NFR-2 y NFR-3                                 |

No se persigue un % global de cobertura. Se persigue cobertura **alta donde vive el riesgo**
(dinero, caja, licencia) y cero obligación en componentes de presentación.

---

## ADR-012 · Actualizaciones: `electron-updater`, opt-in, nunca durante el servicio

**Decisión.** NSIS + `electron-updater` contra un feed HTTPS estático (S3/R2 + firma).
**Jamás** se actualiza automáticamente con una sesión de caja abierta. La actualización se
ofrece al arrancar, y siempre exige backup previo exitoso.

---

## ADR-013 · Backups: copia consistente + verificación, no `cp` del archivo

**Contexto.** Copiar un `.db` en WAL mientras hay escrituras produce backups corruptos.

**Decisión.** Usar la **Online Backup API** de SQLite (`db.backup()` de `better-sqlite3`),
que produce una copia consistente sin bloquear. Cada backup se **verifica** abriéndolo y
corriendo `PRAGMA integrity_check` antes de darlo por bueno. Un backup no verificado no es
un backup.

**Política:** automático al cerrar caja + diario; retención GFS (7 diarios, 4 semanales,
12 mensuales); destino configurable (local + carpeta de red/pendrive); restauración guiada
que archiva la base actual antes de pisarla.

---

## ADR-014 · Sin i18n en el MVP, pero sin strings hardcodeados

**Decisión.** Todos los textos salen de un catálogo `es-AR` tipado. No se instala `i18next`
todavía, pero no hay literales sueltos en JSX. Agregar un segundo idioma después es mecánico.

---

## ADR-016 · Un formato de módulo por bundle: main ESM, preload CJS, renderer ESM

**Contexto.** Prisma 7 es ESM-only → `"type": "module"`. Pero un preload con `sandbox: true`
**debe** ser CommonJS: Electron no soporta ESM en preloads sandboxeados.

**Decisión.** `main` → ESM (`out/main/index.js`), `preload` → CJS (`out/preload/index.cjs`),
`renderer` → ESM. La seguridad del renderer no se negocia; el formato del preload se adapta.

---

## ADR-017 · El cliente Prisma generado no sale de `infrastructure`

**Decisión.** Se genera en `src/core/shared/infrastructure/prisma/generated/` (fuera de git)
y **sólo** pueden importarlo los repositorios y mappers. Verificado por
`no-restricted-imports` de ESLint, que rompe el build ante una violación.

**Consecuencia.** Cambiar de ORM afecta a una carpeta, no al producto.

---

## ADR-018 · Logger propio en vez de `pino` (revisa ADR original)

**Contexto.** Los transports de `pino` corren en un worker thread que carga un archivo por
ruta; empaquetado, esa ruta cae dentro del `app.asar`, que no es un filesystem real. Falla
sólo en producción.

**Decisión.** Logger propio sin dependencias (~150 líneas): JSON por línea, rotación diaria
y por tamaño, retención, redacción de campos sensibles.

**Justificación.** Una dependencia que resuelve un problema que no tenemos y agrega uno que
sí importa, sobra.

---

## ADR-019 · Fronteras verificadas con `no-restricted-imports`, no con `eslint-plugin-boundaries`

**Decisión.** Reglas nativas de ESLint con patrones por directorio. Menos piezas móviles,
cero dependencias extra, mismo efecto: **si el import viola la arquitectura, no compila.**

---

## ADR-020 · Una sola conexion viva de escritura, gobernada por Prisma

**Contexto.** El diseno preveia usar `better-sqlite3` sincronico en el camino critico y
Prisma para el CRUD administrativo. Al implementarlo aparecio el problema: el adapter de
Prisma abre **su propia** conexion. Dos conexiones son dos ambitos de transaccion distintos,
y una venta que se parte en dos commits no es una venta: es un bug contable.

**Decision.** Una unica conexion viva, la de Prisma. La conexion directa de `better-sqlite3`
existe solo durante el arranque —PRAGMAs persistentes, `integrity_check`, migraciones— y se
cierra **antes** de que Prisma abra la suya. Los backups abren su propia conexion efimera de
solo lectura cuando hacen falta.

**Consecuencia.** El `UnitOfWork` es asincronico. Se pierde el argumento de "transacciones
sincronicas" de ADR-003, pero se conserva lo que de verdad importaba: cero I/O de red, un
unico escritor y atomicidad real. El presupuesto de latencia (doc 04) sigue teniendo 18x de
margen sobre el objetivo.

---

## ADR-015 · `utilityProcess` para trabajo pesado

**Decisión.** Backups, reportes de rango largo, exportaciones y el test de carga corren en un
`utilityProcess` de Electron con su propia conexión de sólo lectura. El main nunca se bloquea
más de 5 ms mientras hay una barra vendiendo.
