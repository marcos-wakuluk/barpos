# BarPOS

Sistema de punto de venta de escritorio para **barras de boliches, eventos, festivales y
bares**. Windows. 100% offline. Optimizado para una sola cosa: vender un trago en menos de
un segundo.

> **Estado: Sprint 2 cerrado — autenticacion.**
> Login tactil, roles, permisos verificados en el proceso principal, ABM de
> usuarios y sesion con bloqueo por inactividad. 328 tests.
> Ver [`docs/12-cierre-sprint-2.md`](docs/12-cierre-sprint-2.md).

## Arranque rapido

```bash
npm install       # dependencias + rebuild de nativos + cliente Prisma
npm run setup     # .env, migraciones embebidas, cliente Prisma
npm run dev       # levanta la aplicacion
npm run verify    # formato + lint + tipos + tests
npm run build:win # instalador NSIS (requiere Windows)
npm run doctor    # diagnostico del entorno
```

Si algo falla, ver [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md).

## Documentacion

| #   | Documento                                                 | Contenido                                                        |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| 00  | [Vision y alcance](docs/00-vision-y-alcance.md)           | Tesis del producto, contexto real de uso, que NO es, NFRs        |
| 01  | [Arquitectura](docs/01-arquitectura.md)                   | Hexagonal en Electron, feature-first, IPC tipado, camino critico |
| 02  | [Decisiones tecnicas](docs/02-decisiones-tecnicas.md)     | 20 ADRs con contexto, decision y consecuencias                   |
| 03  | [Modelo de datos](docs/03-modelo-de-datos.md)             | Schema Prisma completo, indices, justificaciones                 |
| 04  | [Casos de uso y flujos](docs/04-casos-de-uso-y-flujos.md) | 50+ casos de uso, flujos criticos, maquinas de estado            |
| 05  | [Licenciamiento](docs/05-licenciamiento.md)               | Machine ID, Ed25519, activacion offline, degradacion             |
| 06  | [Riesgos](docs/06-riesgos.md)                             | Registro con probabilidad, severidad y mitigacion                |
| 07  | [Roadmap y backlog](docs/07-roadmap-y-backlog.md)         | Sprints, MVP, backlog estimado, definicion de terminado          |
| 08  | [UX y design system](docs/08-ux-y-design-system.md)       | Layout del POS, tokens, movimiento, anti-patrones                |
| 09  | [Validacion tecnica](docs/09-validacion-tecnica.md)       | Revision previa al codigo y correcciones aplicadas               |
| 10  | [Cierre del Sprint 0](docs/10-cierre-sprint-0.md)         | Cimientos: toolchain, persistencia, IPC                          |
| 11  | [Cierre del Sprint 1](docs/11-cierre-sprint-1.md)         | El core: dominio, puertos, repositorios, seeds                   |
| 12  | [Cierre del Sprint 2](docs/12-cierre-sprint-2.md)         | Autenticacion: login, roles, permisos, sesion                    |

## Estructura

```
src/
├── core/                    # No conoce Electron ni React. Corre igual en un servidor.
│   ├── shared/              #   kernel · domain · application · infrastructure
│   └── features/
│       ├── auth/            #   User, Role, Pin, permisos, hashing
│       ├── catalog/         #   Category, Product, historial de precios
│       ├── cash-session/    #   Turno de caja, movimientos, arqueo ciego
│       ├── sales/           #   Venta inmutable, lineas, pagos, anulacion
│       ├── audit/           #   Registro append-only
│       └── provisioning/    #   Seed idempotente de la instalacion
├── shared-contracts/        # Contrato IPC y DTOs. Lo unico que comparten main y renderer.
├── main/                    # Bootstrap, contenedor de dependencias, router IPC, ventanas
├── preload/                 # Puente sandboxeado. Sin logica, sin dependencias.
└── renderer/                # React. Solo UI.
```

Cada feature del core se organiza en `domain/` (entidades, VOs, puertos),
`application/` (casos de uso) e `infrastructure/` (implementaciones).

## Stack

Electron 43 · React 19 · TypeScript 5.9 · Vite 7 · Mantine 9 · Zustand · Zod 4 ·
Prisma 7 (adapter `better-sqlite3`) · SQLite · Vitest · Playwright · electron-builder

## Las cinco reglas del proyecto

1. **La venta nunca falla.** Ni por la impresora, ni por la licencia, ni por la red.
2. **El dinero es entero.** Centavos. Jamas un `float`. Hay un test que lo verifica en el schema.
3. **Las ventas son inmutables.** Anular crea un registro; nunca modifica ni borra.
4. **El dominio no sabe donde vive.** Ni Electron, ni React, ni Prisma dentro de `core/*/domain`.
   Lo verifica ESLint: si el import viola la arquitectura, no compila.
   Los ids llevan marca nominal: pasar un `productId` donde va un `categoryId` tampoco compila.
5. **Si tarda lo suficiente como para necesitar un spinner, el diseno fallo.**
