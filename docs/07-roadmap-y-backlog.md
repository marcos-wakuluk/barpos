# BarPOS — Roadmap, MVP y Backlog

## 1. Estrategia de entrega

Se entrega en **sprints verticales**, no por capas. Nunca "el sprint de la base de datos":
siempre "el sprint en que ya se puede vender". Al final de cada sprint hay un **instalador
funcionando**, no una rama con código.

Orden de ataque, en función del riesgo:

1. **Primero lo que puede matar el proyecto** (empaquetado, licencia, persistencia).
2. **Después el corazón** (la pantalla de venta).
3. **Después lo que rodea al corazón** (caja, catálogo, impresión).
4. **Al final lo que se puede pulir sin riesgo** (reportes, ajustes, estética).

---

## 2. Roadmap

### 🔧 Sprint 0 — Cimientos y de-risking

> Objetivo: **eliminar el riesgo R-01 antes de invertir en features.**

- Monorepo, TypeScript estricto, `electron-vite`, ESLint + Prettier + Husky + lint-staged.
- Reglas de frontera con `eslint-plugin-boundaries` (que la arquitectura sea _verificable_).
- Prisma + `better-sqlite3` adapter + migrador propio + PRAGMAs.
- **Instalador NSIS funcionando en Windows limpio, abriendo, migrando y escribiendo.**
- CI: lint + typecheck + test + build del instalador.
- Vitest y Playwright configurados con un test de humo cada uno.

**Criterio de salida:** doble clic en el `.exe` en una VM Windows limpia → la app abre,
crea la base, escribe una fila, la lee. Sin eso, no se avanza.

### 🔐 Sprint 1 — Núcleo, licencia y sesión

- Kernel: `Result`, `Money`, `DomainEvent`, `UseCase`, `UnitOfWork`, DI, logger, `Clock`.
- Router IPC tipado + middlewares + mapeo de errores.
- Licenciamiento: MachineId, verificación Ed25519, activación por archivo, modo demo,
  degradación (doc 05).
- Auth: usuarios, roles, PIN con Argon2id, login, bloqueo por intentos, auditoría.
- Shell de la UI: tema oscuro, layout, router, error boundary, pantalla de login con teclado
  numérico gigante.

### 🍹 Sprint 2 — Catálogo y **la pantalla de venta**

> El sprint más importante del proyecto.

- Categorías y productos (CRUD, colores, orden, activo).
- Cache de catálogo en el main + push de invalidación al renderer.
- **Pantalla POS**: tira de categorías + grilla de botones gigantes, virtualizada.
- `RegisterSaleUseCase` completo: idempotencia, transacción, `saleNumber`, outbox.
- Modo un-toque y modo acumular. Panel de ticket. Undo. Atajos de teclado.
- Optimistic UI + feedback con Framer Motion.
- **Benchmark de latencia como test automatizado** (falla el build si p99 > 400 ms).

**Criterio de salida:** se pueden hacer 100 ventas seguidas sin tocar el mouse.

### 💵 Sprint 3 — Caja e impresión

- Apertura, movimientos, cierre con arqueo ciego, corte X, cierre forzado.
- Índice único parcial de sesión abierta.
- Generador ESC/POS propio (58/80 mm), plantillas, cola persistida con reintentos.
- Los 4 transportes + test de impresión + perfiles por marca.
- Anulación con autorización y auditoría.
- **Test de carga: 200.000 ventas.**

### 📊 Sprint 4 — Reportes, backups y ajustes

- Capa de lectura CQRS con SQL directo tipado.
- Reportes P0 + gráficos Recharts + TanStack Table.
- Exportación CSV/XLSX.
- Backups: online backup API, verificación, retención GFS, restauración guiada.
- Ajustes generales, gestión de usuarios, visor de logs, `diagnostics.zip`.

### 📦 Sprint 5 — Endurecimiento y release 1.0

- Soak test de 8 h. Auditoría de rendimiento y de memoria.
- Suite E2E de los 5 flujos críticos.
- Asistente de primera configuración.
- Instalador firmado con certificado EV + `electron-updater`.
- Manual de usuario, manual de instalación, EULA, runbook de soporte.
- **Piloto en un cliente real durante una noche completa.**

### 🚀 Post 1.0

| Versión  | Contenido                                                                       |
| -------- | ------------------------------------------------------------------------------- |
| **v1.1** | Multipuesto LAN · listas de precio / happy hour · stock simple · cuenta abierta |
| **v1.2** | Plugin fiscal (ARCA) · integración con posnet · lector de código de barras      |
| **v2.0** | Sync cloud · dashboard web · multi-sucursal · app móvil de consulta             |

---

## 3. Alcance del MVP (vendible)

**Adentro:**
Licencia y activación · Login por PIN y roles · Categorías y productos · Pantalla de venta
completa · Caja (apertura, movimientos, cierre con arqueo) · Anulación con autorización ·
Impresión ESC/POS con cola · Reportes P0 · Backups automáticos verificados · Ajustes ·
Auditoría · Instalador Windows.

**Afuera, y es una decisión, no un olvido:**
Multipuesto · Sync cloud · Stock · Cuenta abierta · Facturación fiscal · Descuentos y
promociones complejas · Fidelización · Múltiples monedas · Reportes personalizables.

**La pregunta de corte:** _¿un boliche puede operar una noche entera y cerrar caja sin esto?_
Si la respuesta es sí, no entra al MVP.

---

## 4. Backlog priorizado (épicas → historias)

Formato: `[Prio] ID · Historia · Estimación (puntos)`

### EP-1 · Fundaciones

```
[P0] F-01  Scaffold del monorepo con electron-vite y TS estricto           (5)
[P0] F-02  Toolchain de calidad: ESLint, Prettier, Husky, boundaries       (3)
[P0] F-03  Spike: instalador Windows con SQLite escribiendo                (8)
[P0] F-04  Migrador propio con checksum y backup previo                    (5)
[P0] F-05  Contenedor de DI y composition root                             (3)
[P0] F-06  Router IPC tipado con middlewares                               (8)
[P0] F-07  Kernel: Result, Money, errores de dominio, Clock, IdGenerator   (5)
[P0] F-08  Logger estructurado con rotación                                (3)
[P0] F-09  Pipeline de CI con build del instalador                         (5)
```

### EP-2 · Licenciamiento

```
[P0] L-01  Cálculo de MachineId con tolerancia ponderada                   (8)
[P0] L-02  Verificación Ed25519 y parser de licencia                       (5)
[P0] L-03  Activación desde archivo (UI + validación)                      (5)
[P0] L-04  Modo demo con límites                                           (3)
[P0] L-05  Política de degradación y banners                               (3)
[P0] L-06  Ancla monótona de reloj y detección de tampering                (5)
[P1] L-07  CLI del vendedor para emitir licencias                          (5)
[P2] L-08  Servidor de licencias y portal                                  (21)
```

### EP-3 · Identidad y acceso

```
[P0] A-01  Entidad User + hashing Argon2id                                 (3)
[P0] A-02  LoginUseCase con rate limiting y bloqueo                        (5)
[P0] A-03  Pantalla de login con teclado numérico gigante                  (5)
[P0] A-04  Roles y permisos + guard de permisos en IPC                     (8)
[P0] A-05  ABM de usuarios (admin)                                         (5)
[P0] A-06  Elevación por PIN de supervisor                                 (5)
[P1] A-07  Cambio rápido de usuario                                        (3)
```

### EP-4 · Catálogo

```
[P0] C-01  ABM de categorías con color e ícono                             (5)
[P0] C-02  ABM de productos                                                (8)
[P0] C-03  Historial de cambios de precio                                  (3)
[P0] C-04  Cache de catálogo con invalidación por push                     (5)
[P1] C-05  Reordenamiento drag & drop                                      (5)
[P1] C-06  Editor visual de la grilla del POS                              (13)
[P1] C-07  Importación desde CSV/XLSX                                      (8)
[P2] C-08  Listas de precio y happy hour                                   (13)
```

### EP-5 · Ventas ⭐

```
[P0] S-01  Agregado Sale + invariantes + tests unitarios                   (8)
[P0] S-02  RegisterSaleUseCase con idempotencia y transacción              (13)
[P0] S-03  Grilla POS virtualizada con botones gigantes                    (13)
[P0] S-04  Modo un-toque                                                   (5)
[P0] S-05  Modo acumular + panel de ticket                                 (8)
[P0] S-06  Medios de pago y cálculo de vuelto                              (5)
[P0] S-07  Undo del último ítem y de la última venta                       (5)
[P0] S-08  VoidSaleUseCase con autorización y auditoría                    (8)
[P0] S-09  Optimistic UI + feedback visual                                 (5)
[P0] S-10  Atajos de teclado                                               (5)
[P0] S-11  Benchmark de latencia automatizado                              (5)
[P1] S-12  Búsqueda de productos por teclado                               (5)
[P1] S-13  Descuentos con permiso                                          (5)
[P2] S-14  Cuenta abierta / tarjeta de consumo                             (21)
```

### EP-6 · Caja

```
[P0] K-01  Agregado CashSession + máquina de estados                       (8)
[P0] K-02  Apertura con fondo inicial                                      (5)
[P0] K-03  Movimientos de efectivo                                         (5)
[P0] K-04  Cierre con arqueo ciego y cálculo de esperado                   (13)
[P0] K-05  Comprobante Z impreso                                           (5)
[P0] K-06  Detección y cierre forzado de sesión huérfana                   (5)
[P1] K-07  Corte X de control                                              (3)
```

### EP-7 · Impresión

```
[P0] P-01  Generador ESC/POS (texto, alineación, tamaño, corte, cajón)     (13)
[P0] P-02  Motor de layout por columnas para 58 y 80 mm                    (8)
[P0] P-03  Cola persistida con reintentos y backoff                        (8)
[P0] P-04  Transporte spooler de Windows (RAW)                             (8)
[P0] P-05  Transporte de red TCP:9100                                      (5)
[P0] P-06  Editor de plantilla de ticket + vista previa                    (8)
[P0] P-07  Test de impresión y perfiles por marca                          (5)
[P1] P-08  Transporte USB/Serie                                            (8)
[P1] P-09  Reimpresión de tickets                                          (3)
[P1] P-10  Impresión de logo (bitmap)                                      (5)
```

### EP-8 · Reportes

```
[P0] R-01  Capa de lectura CQRS con SQL tipado                             (8)
[P0] R-02  Reporte de la jornada                                           (8)
[P0] R-03  Reporte por rango de fechas                                     (5)
[P0] R-04  Ranking por producto y por categoría                            (5)
[P0] R-05  Historial de sesiones y diferencias                             (5)
[P0] R-06  Reporte de anulaciones                                          (5)
[P1] R-07  Rendimiento por cajero                                          (5)
[P1] R-08  Curva horaria (Recharts)                                        (5)
[P1] R-09  Exportación CSV/XLSX                                            (5)
[P2] R-10  Exportación PDF                                                 (8)
```

### EP-9 · Plataforma

```
[P0] X-01  Backup con Online Backup API + verificación                     (8)
[P0] X-02  Scheduler de backups y retención GFS                            (5)
[P0] X-03  Restauración guiada con archivado previo                        (8)
[P0] X-04  Ajustes generales                                               (5)
[P0] X-05  Registro de auditoría + visor                                   (5)
[P1] X-06  Visor de logs y diagnostics.zip                                 (5)
[P1] X-07  Asistente de primera configuración                              (13)
[P1] X-08  electron-updater con feed firmado                               (8)
[P2] X-09  Modo servidor LAN                                               (21)
```

**Total P0 ≈ 340 puntos.** Con velocidad de ~40 puntos/sprint: **8–9 sprints**
(4–5 meses a tiempo completo) hasta un 1.0 vendible.

---

## 5. Definición de Terminado

Una historia está terminada cuando:

- [ ] Cumple los criterios de aceptación.
- [ ] Tiene tests unitarios (dominio y caso de uso ≥ 90%).
- [ ] Pasa lint, typecheck y las reglas de frontera.
- [ ] Sin archivos > 200 líneas ni funciones > 30.
- [ ] Los errores están manejados y mapeados a mensajes en castellano.
- [ ] Documentada si introduce una decisión (ADR nuevo).
- [ ] Probada manualmente en el instalador de Windows, no sólo en `dev`.
- [ ] Sin `TODO`, sin código comentado, sin `console.log`.

---

## 6. Diferenciales de la versión comercial

Lo que hace que se pueda **cobrar** por esto, más allá de que funcione:

1. **Velocidad demostrable.** En la demo se cronometra: 20 ventas en menos de 30 segundos.
2. **Control anti-fraude.** Arqueo ciego + reporte de anulaciones por cajero. Esto le habla
   directo al dueño, que es quien firma.
3. **Cero configuración de red.** Se instala y anda. Sin servidor, sin nube, sin excusas.
4. **Instalación en 30 minutos** por un técnico con el asistente.
5. **Backups que de verdad restauran**, probados en cada release.
6. **Soporte diagnosticable** con un archivo de un clic.
7. **Licenciamiento serio**, que protege el negocio del vendedor.

---

## 7. Mejoras futuras (registradas, no planificadas)

Sync cloud bidireccional con resolución de conflictos · dashboard web para dueños con varios
locales · app móvil de consulta en vivo · integración con posnet y billeteras QR · pantalla
secundaria para el cliente · autoservicio en kiosco · impresión en cocina/barra remota ·
inventario por receta · programa de fidelización · analítica predictiva de demanda por noche ·
integración con control de acceso y RRPP · modo festival multi-barra con recaudación central.
