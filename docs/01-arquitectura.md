# BarPOS — Arquitectura

## 1. Principio rector

> **El renderer no es la aplicación. El renderer es una terminal tonta y rapidísima.**

Toda la lógica de negocio, el acceso a datos, la licencia y la impresión viven en el
**proceso main** de Electron. El renderer (React) sólo pinta y despacha intenciones.

Razones:

1. **Seguridad.** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. El
   renderer nunca ve el filesystem, la DB ni la clave pública de licencias.
2. **Portabilidad futura.** Si el core no depende de Electron, mañana el mismo core corre en
   un servidor Node y el renderer se convierte en la web app / la app móvil. Sin reescritura.
3. **Integridad.** Un único escritor sobre SQLite. Sin condiciones de carrera entre ventanas.

```
┌─────────────────────────────────────────────────────────────────┐
│  RENDERER (sandbox)  — React + TS + Mantine + Zustand           │
│  Sólo UI. Sin lógica de negocio. Sin acceso a Node.             │
└───────────────────────────┬─────────────────────────────────────┘
                            │  window.barpos.invoke('sales.register', dto)
                            │  contextBridge · canal único tipado
┌───────────────────────────▼─────────────────────────────────────┐
│  PRELOAD  — superficie mínima, 100% tipada, sin lógica          │
└───────────────────────────┬─────────────────────────────────────┘
                            │  ipcMain.handle  →  IPC Router
┌───────────────────────────▼─────────────────────────────────────┐
│  MAIN PROCESS                                                   │
│                                                                 │
│   ┌───────────────────────────────────────────────────────┐     │
│   │ CAPA 4 · Adaptadores primarios (Delivery)             │     │
│   │  ipc-router · (futuro) http-server · cli              │     │
│   ├───────────────────────────────────────────────────────┤     │
│   │ CAPA 3 · Aplicación (Casos de uso)                    │     │
│   │  RegisterSaleUseCase · OpenCashSessionUseCase · ...   │     │
│   │  Orquestación · Transacciones · Eventos de dominio    │     │
│   ├───────────────────────────────────────────────────────┤     │
│   │ CAPA 2 · Dominio  (CERO dependencias externas)        │     │
│   │  Entidades · Value Objects (Money, Sku) · Políticas   │     │
│   │  Puertos (interfaces): SaleRepository, Printer, Clock │     │
│   ├───────────────────────────────────────────────────────┤     │
│   │ CAPA 1 · Adaptadores secundarios (Infraestructura)    │     │
│   │  Prisma/SQLite · ESC/POS · FS · Crypto · Logger       │     │
│   └───────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
```

**Regla de dependencia (verificada por ESLint, no por buena voluntad):** las flechas apuntan
siempre hacia adentro. `domain` no importa nada de `infrastructure`, `application` ni
`electron`. Se hace cumplir con `eslint-plugin-boundaries` y falla el build si se viola.

## 2. Por qué hexagonal y no "MVC con servicios"

Porque el requisito explícito es _"dejar preparada la arquitectura para cloud, multi-sucursal,
API, dashboard web y app móvil"_. Eso sólo es gratis si el caso de uso no sabe **quién** lo
invoca ni **dónde** persiste.

`RegisterSaleUseCase.execute(dto)` es idéntico si lo llama un `ipcMain.handle`, un
`app.post('/sales')` de Fastify o un job de sincronización. Esa es toda la preparación
para el futuro que hace falta hoy — y no cuesta nada implementarla desde el inicio.

## 3. Estructura Feature-First

Feature-first **por encima** de layer-first. Cada feature contiene sus propias capas.
Esto evita el clásico `services/` con 40 archivos sin relación entre sí.

```
src/
├── main/                          # Proceso principal de Electron
│   ├── bootstrap/                 # Arranque, ventanas, ciclo de vida, DI
│   ├── ipc/                       # Router IPC + middlewares (auth, log, error)
│   └── main.ts
│
├── preload/
│   └── preload.ts                 # contextBridge, superficie mínima
│
├── renderer/                      # React
│   ├── app/                       # Providers, router, theme, error boundary
│   ├── shared/                    # UI kit propio, hooks, utils del renderer
│   └── features/                  # Un directorio por feature (UI)
│       ├── pos/                   # ⭐ Pantalla de venta
│       ├── auth/
│       ├── cash-session/
│       ├── catalog/
│       ├── reports/
│       └── settings/
│
├── core/                          # ⭐ CORE AGNÓSTICO — no importa Electron ni React
│   ├── shared/
│   │   ├── domain/                # Money, Id, Result, DomainEvent, errores base
│   │   ├── application/           # UseCase<I,O>, UnitOfWork, EventBus (puertos)
│   │   └── kernel/                # Clock, Logger, IdGenerator (puertos)
│   └── features/
│       ├── auth/
│       │   ├── domain/            # User, Role, Permission, PinHash
│       │   ├── application/       # LoginUseCase, ...
│       │   └── infrastructure/    # PrismaUserRepository, Argon2Hasher
│       ├── catalog/               # Product, Category, PriceList
│       ├── sales/                 # ⭐ Sale, SaleLine, Payment, VoidSale
│       ├── cash-session/          # CashSession, CashMovement, arqueo
│       ├── printing/              # TicketTemplate, EscPosRenderer, PrintQueue
│       ├── licensing/             # MachineId, License, Activation
│       ├── reporting/             # Consultas de lectura (CQRS-lite)
│       ├── backup/
│       └── audit/
│
└── shared-contracts/              # ⭐ Único módulo importado por main Y renderer
    ├── ipc/                       # Nombres de canal + tipos req/res
    └── dto/                       # DTOs + schemas Zod compartidos
```

### Anatomía de una feature del core

```
core/features/sales/
├── domain/
│   ├── sale.entity.ts             # Agregado raíz. Invariantes. Sin ORM.
│   ├── sale-line.vo.ts
│   ├── sale.events.ts             # SaleRegistered, SaleVoided
│   ├── sale.errors.ts
│   └── ports/
│       ├── sale.repository.ts     # interface (puerto)
│       └── ticket-printer.ts      # interface (puerto)
├── application/
│   ├── register-sale/
│   │   ├── register-sale.usecase.ts
│   │   ├── register-sale.dto.ts
│   │   └── register-sale.usecase.spec.ts
│   └── void-sale/
└── infrastructure/
    ├── prisma-sale.repository.ts  # implementa el puerto
    └── sale.mapper.ts             # Prisma model ⇄ entidad de dominio
```

> **Regla dura:** ningún archivo supera las 200 líneas. Ninguna función supera las 30.
> Se hace cumplir con ESLint (`max-lines`, `complexity`, `max-lines-per-function`).

## 4. Contrato IPC tipado (mini-tRPC propio)

No se usa `ipcRenderer.send` suelto por la aplicación. Se define un **registro central de
procedimientos** con entrada/salida tipada y validada con Zod.

```ts
// shared-contracts/ipc/contract.ts
export const ipcContract = {
  'sales.register': { input: RegisterSaleSchema, output: SaleReceiptSchema },
  'sales.void': { input: VoidSaleSchema, output: z.void() },
  'cash.open': { input: OpenSessionSchema, output: CashSessionSchema },
  // ...
} as const satisfies IpcContract;

export type IpcChannel = keyof typeof ipcContract;
```

El renderer obtiene autocompletado e inferencia de tipos end-to-end:

```ts
const receipt = await ipc.invoke('sales.register', { productId, sessionId });
//    ^? SaleReceipt
```

**Middlewares del router IPC** (ejecutan en orden, en el main):
`requestId` → `logging` → `licenseGuard` → `authGuard` → `permissionGuard` →
`zodValidation` → `useCase` → `errorMapper`.

Beneficio clave: la validación y la autorización **no se pueden saltear desde el renderer**,
porque no viven ahí. Un renderer comprometido no puede registrar una venta sin sesión de caja
abierta ni sin licencia válida.

## 5. Estrategia de datos y rendimiento

### 5.1 El camino crítico de la venta

```
[Tap]
  │
  ├─▶ 1. Renderer: feedback visual inmediato (< 16 ms, animación Framer Motion)
  │      + optimistic update del total en pantalla
  │
  ├─▶ 2. IPC → RegisterSaleUseCase
  │      · valida sesión de caja abierta
  │      · construye agregado Sale (Money en enteros)
  │      · UnitOfWork: INSERT sale + INSERT sale_line + INSERT outbox_event
  │        en UNA transacción síncrona (better-sqlite3)
  │      · COMMIT  ← acá la venta ya es indestructible
  │
  ├─▶ 3. Respuesta al renderer (confirma o revierte el optimistic update)
  │
  └─▶ 4. FUERA del camino crítico, asíncrono:
         · encolar ticket en PrintQueue (persistida en DB)
         · publicar SaleRegistered en el EventBus
         · actualizar proyecciones de reporte / totales de caja
```

La impresión **nunca** bloquea. Si la impresora falla, la venta ya existe y el ticket queda
en la cola con estado `FAILED` y reintento manual desde la UI. Esto es innegociable: una
venta perdida es plata perdida; un ticket no impreso es una molestia.

### 5.2 SQLite: configuración de producción

```sql
PRAGMA journal_mode = WAL;          -- lecturas concurrentes con escrituras
PRAGMA synchronous  = NORMAL;       -- por defecto (rápido y seguro en WAL)
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA cache_size   = -64000;       -- 64 MB de cache
PRAGMA temp_store   = MEMORY;
PRAGMA mmap_size    = 268435456;    -- 256 MB
PRAGMA wal_autocheckpoint = 1000;
```

> `synchronous = NORMAL` en WAL puede perder el **último** commit ante corte de energía
> (no corrompe la base). Para el `COMMIT` de una venta se eleva puntualmente a `FULL`.
> Es el único lugar donde se paga ese costo (~1–2 ms en SSD), y ahí sí vale la pena.

### 5.3 Dinero

**Nunca `float`. Nunca `Decimal` de JS.** Todos los importes son `Int` en la unidad mínima
(centavos). Un Value Object `Money` encapsula moneda + monto entero y prohíbe operaciones
entre monedas distintas. El redondeo se aplica una sola vez, explícitamente, en el borde.

### 5.4 Lecturas: CQRS-lite

Los reportes **no** pasan por el modelo de dominio. Son consultas SQL directas de sólo
lectura (`$queryRaw` tipado) contra vistas/índices diseñados para ese acceso. Reconstruir
50.000 agregados `Sale` para sumar un total es absurdo. Escritura por dominio, lectura por SQL.

## 6. Preparación para cloud (sin implementarla)

Se construye hoy sólo lo que es caro agregar después:

| Decisión                                            | Costo hoy  | Beneficio mañana                                             |
| --------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| IDs **UUIDv7** en vez de autoincremental            | Nulo       | Sin colisiones al fusionar sucursales; ordenables por tiempo |
| Tabla `outbox_event` append-only                    | ~15 líneas | Sincronización confiable sin doble escritura                 |
| `updatedAt` + `deletedAt` (soft delete) en catálogo | Nulo       | Resolución de conflictos LWW                                 |
| `deviceId` + `siteId` en toda venta                 | Nulo       | Multi-sucursal y multi-puesto sin migración                  |
| Ventas **inmutables** (anulación = registro nuevo)  | Nulo       | Replicación trivial; auditoría real                          |
| Core sin dependencia de Electron                    | Nulo       | El mismo core corre en un servidor                           |

Lo que **no** se hace ahora: cliente de sync, resolución de conflictos, auth cloud, API HTTP.
El esqueleto queda; la carne se agrega en la v2.

## 7. Multipuesto en LAN (v1.1, previsto)

Varias barras, una base. Se prevé el modo `SERVER` / `CLIENT`: una máquina designada expone
los mismos casos de uso vía HTTP en la LAN, y las demás reemplazan el adaptador IPC-local por
un adaptador IPC→HTTP. **El renderer no cambia una sola línea** — es exactamente el beneficio
que paga la arquitectura hexagonal.

## 8. Errores y observabilidad

- Tipo `Result<T, E>` en los casos de uso para errores esperados (regla de negocio violada).
  `throw` reservado para lo verdaderamente excepcional.
- Jerarquía de errores de dominio con código estable (`SALE_NO_OPEN_SESSION`), mapeados a
  mensajes en castellano rioplatense en el borde. El dominio no conoce el idioma de la UI.
- Logging estructurado JSON con rotación diaria (`pino` + `pino-roll`), guardado en
  `%APPDATA%/BarPOS/logs`. Nunca se loguean PIN ni claves.
- Un `diagnostics.zip` exportable desde Ajustes con logs + versión + schema + estado de
  licencia, para soporte remoto. Detalle chico, enorme en soporte real.
