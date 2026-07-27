# Sprint 1 — Cierre

Objetivo: **un core solido sobre el que apoyar todas las funcionalidades.** Sin pantallas
de negocio.

## Lo que se decidio NO hacer

**`Either<L, R>`.** Se pidió junto con `Result<T, E>`. Son la misma estructura con nombres
distintos: `Either` es la version generica, `Result` la especializada en exito/error, que es
el unico uso que tiene este proyecto. Implementar las dos significa dos idiomas conviviendo
en el mismo codigo, dos formas de encadenar y la pregunta permanente de cual toca en cada
lugar. `Result` se queda; si alguna vez hace falta un `Either` de verdad —dos alternativas
sin jerarquia de error— se agrega ahi.

**`BaseRepository<T>` generico.** Un puerto con CRUD generico prometeria `findAll()` y
`delete()` sobre agregados donde esas operaciones no deben existir: una venta **no se borra
nunca** (ADR-006) y un usuario tampoco (lo referencia la auditoria). Cada agregado declara su
propio puerto con las operaciones que sus casos de uso necesitan. Lo que si se comparte
—paginacion, normalizacion de limites— vive en `application/repository.ts`.

**`EventBus`: se hizo, y aporta.** La razon concreta: la venta no puede depender de la
impresora. `RegisterSale` publica `SaleRegistered` y termina; quien imprime, quien actualiza
totales y quien audita se suscriben aparte. Contrato: **un handler que falla nunca afecta al
publicador**, y hay tests que lo verifican.

## Bugs reales encontrados

**1. Bug del Sprint 0: el `UnitOfWork` no era transaccional.** `prisma.$transaction(cb)`
recibe un cliente transaccional, pero mi implementacion lo descartaba y los repositorios
seguian usando la conexion raiz. Toda escritura "transaccional" corria en realidad fuera de
la transaccion. En una venta con multiples inserciones, un fallo a mitad de camino habria
dejado la base inconsistente: exactamente el escenario que la arquitectura promete evitar.

Corregido con `PrismaContext` sobre `AsyncLocalStorage`. Se eligio esa via —y no pasar `tx`
por parametro— porque con parametros basta olvidarse una vez para que una escritura quede
afuera. Con almacenamiento de contexto, olvidarse es imposible.

**2. `fromSnapshot` reejecutaba invariantes de creacion.** Una linea de venta anulada tiene
importes negativos y jamas pasaria la validacion de alta, asi que una venta anulada no se
podia releer de la base. Rehidratar no es crear: las invariantes se aplican una vez.

**3. El orden de las lineas dependia de la base.** El viaje de ida y vuelta por snapshot no
era estable. Ahora `Sale.register` normaliza por `lineOrder`: el orden de impresion de un
ticket no puede depender de como devolvio las filas SQLite.

## Entregado

| Capa                   | Contenido                                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Kernel**             | `Result`, errores con codigo estable, `Clock`, `IdGenerator`, ids con marca nominal, `businessDate` con corte horario, `DateRange` semiabierto, puerto `EventBus` |
| **Dominio compartido** | `Money`, `Entity`, `AggregateRoot` con eventos                                                                                                                    |
| **Aplicacion**         | `UseCase`, `UnitOfWork`, `OutboxRepository`, `DomainEventDispatcher`, paginacion                                                                                  |
| **Infraestructura**    | `PrismaContext` transaccional, `PrismaUnitOfWork`, bus en memoria, outbox, logger, config, huella de maquina                                                      |
| **auth**               | `User` con bloqueo progresivo, `Role` con permisos, VO `Pin`, `ScryptPinHasher`, repositorios                                                                     |
| **catalog**            | `Category`, `Product`, VO `HexColor`, historial de precios, repositorios                                                                                          |
| **cash-session**       | `CashSession` con arqueo ciego, `CashMovement`, VO `CashTotals`, repositorio                                                                                      |
| **sales**              | `Sale` inmutable, `SaleLine` con snapshots, `Payment` con vuelto, repositorio                                                                                     |
| **audit**              | Catalogo de acciones y repositorio append-only                                                                                                                    |
| **provisioning**       | Seed idempotente y transaccional: sitio, dispositivo, roles, admin, categorias, plantilla                                                                         |

## Ids con marca nominal

En un POS circulan decenas de ids `string` a la vez. Pasar un `productId` donde va un
`categoryId` compilaba perfecto y explotaba en runtime con datos reales. Ahora no compila.
El costo es un cast en los mappers, que es el borde donde corresponde pagarlo.

## Verificado ejecutando

```
Test Files  24 passed (24)
     Tests  261 passed (261)
```

Formato, lint, tipos y tests: en verde.

Typecheck de `core/` y `shared-contracts/` con `strict`, `noUncheckedIndexedAccess` y
`exactOptionalPropertyTypes`: **sin errores**.

Cobertura de lo que importa:

- **Jornada operativa** (14 casos): una venta a las 04:30 del domingo pertenece al sabado; el
  instante exacto del corte abre la jornada nueva; toda la noche cae en la misma jornada.
- **Arqueo** (20 casos): la formula del esperado, el umbral que obliga a justificar, el
  congelamiento de los importes al cerrar, el rechazo de cerrar dos veces.
- **Venta** (28 casos): total = suma de lineas, pagos que deben cuadrar, anulacion que deja
  el libro en cero sin tocar la original, imposibilidad de anular una anulacion.
- **Bloqueo de usuario** (20 casos): escalada 5 s → 30 s → 5 min → 15 min con tope.
- **PIN** (18 casos): rechazo de triviales, y que nunca se filtre al serializar.
- **Hashing** (11 casos): sal aleatoria, comparacion en tiempo constante, hashes corruptos
  que devuelven `false` en vez de explotar.

## No verificado en este entorno

Ocho archivos importan el cliente Prisma generado y no se pudieron compilar aca (los binarios
de `binaries.prisma.sh` estan bloqueados). Son los repositorios y el seeder. Su superficie es
fina a proposito: **toda la logica esta en los mappers, que son funciones puras, testeadas y
compiladas**. La deriva contra el schema tampoco queda suelta: cada repositorio asigna el
resultado de Prisma a los tipos de `rows.ts`, asi que un cambio de schema rompe la
compilacion ahi mismo.

Para cerrar: `npm run verify` en la maquina de desarrollo.

## Lo que encontro el lint

`strictTypeChecked` y las reglas de frontera se ejecutaron por primera vez al cerrar el
sprint: 91 errores. Los que valian la pena:

**`max-params` sobre los constructores privados.** `CashSession` recibia **15 parametros
posicionales**, casi todos del mismo tipo (`Date | null`, `number | null`). Intercambiar dos
compilaba perfecto. La regla tenia razon: todas las entidades y value objects pasaron a un
unico objeto de estado, que ademas resulto ser el propio snapshot. `toSnapshot()` quedo en
`{ ...this.state }` y `product.entity.ts` bajo de 262 a 206 lineas.

**`externalizeDepsPlugin` deprecado** en electron-vite 5. Reemplazado por
`build.externalizeDeps`.

**`react-hooks/set-state-in-effect`.** `useIpcQuery` llamaba a `setLoading(true)` de forma
sincronica dentro del efecto, provocando renders en cascada. Ahora el estado de carga se
marca en el manejador de `refetch`, que es donde corresponde.

**`no-base-to-string`.** El logger hacia `String(error)` sobre un `unknown`: un objeto
cualquiera producia `"[object Object]"`, justo el mensaje que no sirve para nada cuando algo
falla en un cliente.

**`unbound-method`.** `s.lines.map(SaleLine.fromSnapshot)` pasaba un metodo estatico como
referencia suelta.

**Una regla de frontera mal escrita, mia.** El patron `**/core/**` del renderer tambien
matcheaba `@mantine/core/styles.css`. Corregido a `@core/*` y `**/src/core/**`.

Los ajustes de configuracion, justificados: `eqeqeq` con `{ null: 'ignore' }` porque
`x == null` es el chequeo idiomatico de nulidad; `no-confusing-void-expression` apagado solo
en tests, donde `it('x', () => expect(a).toBe(b))` es el idioma normal.

## Lo que encontro el typecheck completo

Los ocho archivos que importan el cliente Prisma solo se pudieron compilar en la maquina de
desarrollo. Aparecieron cuatro problemas reales:

**El cliente transaccional de Prisma tambien excluye `$on` y `$use`.** `PrismaTransactionClient`
omitia solo cuatro metodos, asi que el tipo no coincidia con lo que entrega
`$transaction`. Corregido en `prisma-context.ts`.

**`DeepPartial` generico contra `exactOptionalPropertyTypes`.** `ConfigStore.update` usaba un
`DeepPartial<AppConfig>` propio que no admitia `undefined` explicito, mientras el contrato IPC
si lo produce. Se elimino el tipo generico: ahora `update` recibe directamente
`AppConfigPatch`, el mismo tipo que valida Zod en el borde. Una definicion, no dos.

**Project references sin `tsc -b`.** El `tsconfig.json` raiz declaraba references con
`composite: true`, y eso obliga a que **todos** los archivos del programa esten listados,
incluido el cliente Prisma generado que esta deliberadamente excluido. Como no se usa
`tsc -b` —compila Vite—, las references no aportaban nada. Se quitaron.

Efecto secundario que hubo que atender: con el `tsconfig.json` raiz vacio,
`projectService: true` de typescript-eslint se quedaba sin proyecto y las reglas con
informacion de tipos se habrian apagado **en silencio**, que es la peor forma de perder una
verificacion. Ahora los proyectos se declaran explicitos en `eslint.config.js`.

**El test de sandbox leia una API que ya no existe.** `webContents.getLastWebPreferences()`
no esta en los tipos de Electron 43. Se reescribio para verificar el **efecto** en vez de la
configuracion declarada: que el renderer no alcance `require`, `process` ni `module`, y que
el puente exponga exactamente tres claves. Que `sandbox: true` este escrito en el codigo no
prueba nada; que el renderer no llegue a Node, si.

## Listo para el Sprint 2

Los casos de uso ya tienen todo lo que necesitan: agregados con sus invariantes, puertos,
transacciones reales, eventos y datos iniciales. El Sprint 2 escribe `LoginUseCase`,
`RegisterSaleUseCase` y la pantalla de venta.
