# BarPOS — Modelo de Datos

## 1. Convenciones

| Convención | Regla                                                                             |
| ---------- | --------------------------------------------------------------------------------- |
| PK         | `String` UUIDv7, campo `id`                                                       |
| Dinero     | `Int` en centavos. Sufijo `Cents`. Nunca `Float`                                  |
| Fechas     | `DateTime` en **UTC**. La zona horaria se aplica sólo al presentar                |
| Borrado    | **Soft delete** (`deletedAt`) en catálogo y usuarios. **Nunca** en ventas ni caja |
| Auditoría  | `createdAt`, `updatedAt` en toda entidad mutable                                  |
| Sync       | `siteId` + `deviceId` en todo hecho transaccional                                 |
| Naming     | Modelos en `PascalCase` singular, tablas en `snake_case` plural vía `@@map`       |

### Nota sobre la "jornada operativa"

Una noche de boliche cruza la medianoche. Agrupar por fecha calendario es **incorrecto**:
partiría la noche en dos. Toda agregación diaria se hace por **`businessDate`**, un campo
`Date` desnormalizado y persistido que se asigna al abrir la sesión de caja según el
parámetro `dayCutoffHour` (por defecto 06:00). Una venta a las 04:30 del domingo pertenece a
la jornada del sábado. Esto no se calcula al vuelo: se guarda, y por eso los reportes son
rápidos y reproducibles.

---

## 2. Schema Prisma

```prisma
// ─────────────────────────────────────────────────────────────
//  IDENTIDAD DE LA INSTALACIÓN  (preparado multi-sucursal)
// ─────────────────────────────────────────────────────────────

model Site {
  id        String   @id
  name      String
  timezone  String   @default("America/Argentina/Buenos_Aires")
  currency  String   @default("ARS")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  devices      Device[]
  users        User[]
  cashSessions CashSession[]
  sales        Sale[]

  @@map("sites")
}

model Device {
  id         String     @id
  siteId     String
  name       String                      // "Barra Central", "Caja 2"
  kind       DeviceKind @default(BAR)
  machineId  String     @unique          // huella de hardware
  lastSeenAt DateTime?
  createdAt  DateTime   @default(now())

  site         Site          @relation(fields: [siteId], references: [id])
  cashSessions CashSession[]
  sales        Sale[]

  @@index([siteId])
  @@map("devices")
}

enum DeviceKind { BAR CASHIER KIOSK }

// ─────────────────────────────────────────────────────────────
//  IDENTIDAD Y ACCESO
// ─────────────────────────────────────────────────────────────

model User {
  id           String    @id
  siteId       String
  fullName     String
  username     String                     // único por sitio (ver @@unique)
  pinHash      String                     // Argon2id
  roleId       String
  isActive     Boolean   @default(true)
  failedLogins Int       @default(0)
  lockedUntil  DateTime?
  lastLoginAt  DateTime?
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
  deletedAt    DateTime?

  site Site @relation(fields: [siteId], references: [id])
  role Role @relation(fields: [roleId], references: [id])

  openedSessions CashSession[] @relation("SessionOpenedBy")
  closedSessions CashSession[] @relation("SessionClosedBy")
  sales          Sale[]        @relation("SaleCashier")
  authorizedVoids Sale[]       @relation("SaleAuthorizedBy")
  cashMovements  CashMovement[]
  auditLogs      AuditLog[]

  @@unique([siteId, username])
  @@index([siteId, isActive])
  @@map("users")
}

model Role {
  id          String   @id
  name        String   @unique            // ADMIN, MANAGER, CASHIER
  isSystem    Boolean  @default(false)    // los de sistema no se borran
  permissions String                      // JSON array de permisos
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users User[]

  @@map("roles")
}

// ─────────────────────────────────────────────────────────────
//  CATÁLOGO
// ─────────────────────────────────────────────────────────────

model Category {
  id        String    @id
  siteId    String
  name      String
  color     String                        // #RRGGBB — canal visual primario
  icon      String?
  sortOrder Int       @default(0)
  isActive  Boolean   @default(true)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  products Product[]

  @@unique([siteId, name])
  @@index([siteId, isActive, sortOrder])
  @@map("categories")
}

model Product {
  id          String    @id
  siteId      String
  categoryId  String
  name        String
  shortName   String?                     // lo que se muestra en el botón gigante
  sku         String?                     // código interno / de barras
  priceCents  Int                         // precio base vigente (denormalizado)
  color       String?                     // hereda de la categoría si es null
  icon        String?
  imagePath   String?                     // relativo a userData/media
  sortOrder   Int       @default(0)
  isActive    Boolean   @default(true)
  isFavorite  Boolean   @default(false)   // fija el producto en la grilla rápida
  trackStock  Boolean   @default(false)   // preparado para v1.1
  stockQty    Int?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  deletedAt   DateTime?

  category   Category       @relation(fields: [categoryId], references: [id])
  priceItems PriceListItem[]
  saleLines  SaleLine[]
  priceLog   PriceChange[]

  @@unique([siteId, sku])
  @@index([siteId, isActive, categoryId, sortOrder])
  @@index([siteId, isFavorite])
  @@map("products")
}

/// Historial de precios: sin esto, un reporte histórico miente.
model PriceChange {
  id         String   @id
  productId  String
  oldCents   Int
  newCents   Int
  changedBy  String
  changedAt  DateTime @default(now())

  product Product @relation(fields: [productId], references: [id])

  @@index([productId, changedAt])
  @@map("price_changes")
}

/// Listas de precio: "Happy Hour", "VIP", "Preventa". El motor existe desde el día 1;
/// la UI la expone en v1.0.
model PriceList {
  id        String    @id
  siteId    String
  name      String
  isDefault Boolean   @default(false)
  validFrom DateTime?
  validTo   DateTime?
  isActive  Boolean   @default(true)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  items PriceListItem[]
  sales Sale[]

  @@index([siteId, isActive])
  @@map("price_lists")
}

model PriceListItem {
  id          String @id
  priceListId String
  productId   String
  priceCents  Int

  priceList PriceList @relation(fields: [priceListId], references: [id], onDelete: Cascade)
  product   Product   @relation(fields: [productId], references: [id])

  @@unique([priceListId, productId])
  @@map("price_list_items")
}

// ─────────────────────────────────────────────────────────────
//  CAJA  (turno)
// ─────────────────────────────────────────────────────────────

model CashSession {
  id             String    @id
  siteId         String
  deviceId       String
  sessionNumber  Int                       // correlativo por dispositivo
  businessDate   DateTime                  // jornada operativa (ver §1)
  status         CashSessionStatus @default(OPEN)

  openedById     String
  openedAt       DateTime  @default(now())
  openingCents   Int                       // fondo inicial

  closedById     String?
  closedAt       DateTime?
  countedCents   Int?                      // lo que el cajero contó (arqueo ciego)
  expectedCents  Int?                      // lo que el sistema calculó
  differenceCents Int?                     // contado − esperado (persistido)
  closingNote    String?

  site      Site  @relation(fields: [siteId],   references: [id])
  device    Device @relation(fields: [deviceId], references: [id])
  openedBy  User  @relation("SessionOpenedBy", fields: [openedById], references: [id])
  closedBy  User? @relation("SessionClosedBy", fields: [closedById], references: [id])

  sales     Sale[]
  movements CashMovement[]

  @@unique([deviceId, sessionNumber])
  @@index([siteId, businessDate])
  @@index([siteId, status])
  @@map("cash_sessions")
}

enum CashSessionStatus { OPEN CLOSED }

/// Todo movimiento de efectivo que NO es una venta.
model CashMovement {
  id          String           @id
  sessionId   String
  type        CashMovementType
  amountCents Int                          // siempre positivo; el tipo define el signo
  reason      String
  userId      String
  createdAt   DateTime @default(now())

  session CashSession @relation(fields: [sessionId], references: [id])
  user    User        @relation(fields: [userId],    references: [id])

  @@index([sessionId, createdAt])
  @@map("cash_movements")
}

enum CashMovementType {
  DEPOSIT      // ingreso de efectivo
  WITHDRAWAL   // retiro / recaudación parcial
  EXPENSE      // gasto (hielo, insumo)
  ADJUSTMENT   // ajuste de arqueo
}

// ─────────────────────────────────────────────────────────────
//  VENTAS  (append-only, inmutable)
// ─────────────────────────────────────────────────────────────

model Sale {
  id           String   @id
  siteId       String
  deviceId     String
  sessionId    String
  saleNumber   Int                          // correlativo humano por sesión
  businessDate DateTime

  type         SaleType   @default(SALE)
  status       SaleStatus @default(COMPLETED)

  subtotalCents Int
  discountCents Int      @default(0)
  totalCents    Int

  priceListId  String?
  cashierId    String
  occurredAt   DateTime @default(now())     // hora real del hecho

  // Anulación (nunca se borra ni se edita la venta original)
  voidsSaleId     String?  @unique
  voidReason      String?
  authorizedById  String?

  // Idempotencia: evita duplicar la venta si el renderer reintenta el IPC
  clientRequestId String? @unique

  site         Site        @relation(fields: [siteId],      references: [id])
  device       Device      @relation(fields: [deviceId],    references: [id])
  session      CashSession @relation(fields: [sessionId],   references: [id])
  cashier      User        @relation("SaleCashier", fields: [cashierId], references: [id])
  authorizedBy User?       @relation("SaleAuthorizedBy", fields: [authorizedById], references: [id])
  priceList    PriceList?  @relation(fields: [priceListId], references: [id])

  voidsSale    Sale?  @relation("SaleVoid", fields: [voidsSaleId], references: [id])
  voidedBy     Sale?  @relation("SaleVoid")

  lines     SaleLine[]
  payments  Payment[]
  printJobs PrintJob[]

  @@unique([sessionId, saleNumber])
  @@index([siteId, businessDate, status])   // reporte diario
  @@index([sessionId, occurredAt])          // detalle de turno
  @@index([siteId, occurredAt])             // rango de fechas
  @@map("sales")
}

enum SaleType   { SALE VOID }
enum SaleStatus { COMPLETED VOIDED }

/// Los datos del producto se COPIAN al momento de la venta.
/// Si mañana cambia el precio o el nombre, el ticket histórico sigue siendo verdadero.
model SaleLine {
  id            String @id
  saleId        String
  productId     String
  productName   String                      // snapshot
  categoryName  String                      // snapshot
  unitCents     Int                         // snapshot
  quantity      Int    @default(1)
  discountCents Int    @default(0)
  totalCents    Int
  lineOrder     Int    @default(0)

  sale    Sale    @relation(fields: [saleId],    references: [id], onDelete: Cascade)
  product Product @relation(fields: [productId], references: [id])

  @@index([saleId])
  @@index([productId])                       // ranking de productos
  @@map("sale_lines")
}

model Payment {
  id          String        @id
  saleId      String
  method      PaymentMethod
  amountCents Int
  tenderedCents Int?                         // con cuánto pagó (para el vuelto)
  changeCents   Int?
  reference   String?                        // últimos 4 dígitos, nº de cupón, etc.
  createdAt   DateTime @default(now())

  sale Sale @relation(fields: [saleId], references: [id], onDelete: Cascade)

  @@index([saleId])
  @@map("payments")
}

enum PaymentMethod { CASH CARD_DEBIT CARD_CREDIT TRANSFER QR VOUCHER OTHER }

// ─────────────────────────────────────────────────────────────
//  IMPRESIÓN
// ─────────────────────────────────────────────────────────────

model PrintJob {
  id          String         @id
  saleId      String?
  templateId  String?
  kind        PrintJobKind   @default(TICKET)
  status      PrintJobStatus @default(PENDING)
  payload     Bytes                          // buffer ESC/POS ya renderizado
  attempts    Int            @default(0)
  lastError   String?
  createdAt   DateTime @default(now())
  printedAt   DateTime?

  sale     Sale?           @relation(fields: [saleId],     references: [id])
  template TicketTemplate? @relation(fields: [templateId], references: [id])

  @@index([status, createdAt])
  @@map("print_jobs")
}

enum PrintJobKind   { TICKET SESSION_CLOSE REPORT TEST }
enum PrintJobStatus { PENDING PRINTING DONE FAILED CANCELLED }

model TicketTemplate {
  id        String   @id
  siteId    String
  name      String
  paperWidth PaperWidth @default(MM_58)
  header    String     @default("")          // texto libre multilínea
  footer    String     @default("")
  logoPath  String?
  showTime  Boolean    @default(true)
  showCashier Boolean  @default(false)
  copies    Int        @default(1)
  isDefault Boolean    @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  printJobs PrintJob[]

  @@map("ticket_templates")
}

enum PaperWidth { MM_58 MM_80 }

// ─────────────────────────────────────────────────────────────
//  PLATAFORMA: licencia, auditoría, config, sync, backups
// ─────────────────────────────────────────────────────────────

model LicenseState {
  id             String   @id @default("singleton")
  licenseKey     String?
  machineId      String
  payloadJson    String?                     // payload de la licencia firmada
  signature      String?                     // Ed25519, base64
  activatedAt    DateTime?
  expiresAt      DateTime?
  lastCheckAt    DateTime?
  lastKnownTime  DateTime?                   // ancla anti-retroceso de reloj
  tamperFlags    String?                     // JSON
  updatedAt      DateTime @updatedAt

  @@map("license_state")
}

model AuditLog {
  id         String   @id
  siteId     String
  userId     String?
  action     String                          // "sale.void", "product.price.change"
  entityType String?
  entityId   String?
  metadata   String?                         // JSON
  ipOrDevice String?
  createdAt  DateTime @default(now())

  user User? @relation(fields: [userId], references: [id])

  @@index([siteId, createdAt])
  @@index([action, createdAt])
  @@map("audit_logs")
}

model Setting {
  key       String   @id
  value     String                           // JSON serializado
  updatedAt DateTime @updatedAt

  @@map("settings")
}

/// Patrón Outbox. Hoy alimenta las proyecciones locales;
/// mañana es el feed de sincronización cloud. Cuesta 15 líneas hoy.
model OutboxEvent {
  id            String    @id
  aggregateType String
  aggregateId   String
  eventType     String
  payload       String                       // JSON
  occurredAt    DateTime  @default(now())
  publishedAt   DateTime?
  syncedAt      DateTime?
  attempts      Int       @default(0)

  @@index([syncedAt, occurredAt])
  @@map("outbox_events")
}

model BackupRecord {
  id         String       @id
  path       String
  sizeBytes  Int
  kind       BackupKind
  status     BackupStatus @default(PENDING)
  checksum   String?
  verifiedAt DateTime?
  error      String?
  createdAt  DateTime @default(now())

  @@index([createdAt])
  @@map("backup_records")
}

enum BackupKind   { AUTO MANUAL PRE_UPDATE PRE_RESTORE }
enum BackupStatus { PENDING DONE FAILED VERIFIED }
```

---

## 3. Decisiones de modelado que merecen justificación

**`SaleLine` guarda snapshots de nombre, categoría y precio.**
Un `JOIN` a `products` para armar un ticket viejo devolvería el precio de _hoy_. El ticket
histórico dejaría de ser verdadero. La desnormalización acá no es un atajo: es corrección.

**`differenceCents` se persiste en vez de calcularse.**
Porque el arqueo es un hecho contable de un momento dado. Si mañana se anula una venta vieja,
la diferencia de aquel cierre no debe cambiar retroactivamente.

**`clientRequestId` único.**
El cajero toca dos veces por nerviosismo, o el IPC reintenta. Sin idempotencia, se cobra dos
veces. Con un `UNIQUE` a nivel de base, es imposible — la garantía está en el motor, no en
una validación de aplicación que se puede saltear.

**`businessDate` desnormalizado.**
Ver §1. Es la diferencia entre un reporte diario correcto y uno que parte la noche al medio.

**`expectedCents` y arqueo ciego.**
El cajero cuenta **sin ver** lo que el sistema espera. Si viera el número, lo copiaría. Es
control interno básico y es un argumento de venta directo al dueño.

---

## 4. Estrategia de índices

Los índices se derivan de las consultas reales, no de la intuición:

| Consulta                   | Índice que la sirve                                 |
| -------------------------- | --------------------------------------------------- |
| Ventas de la jornada       | `sales(siteId, businessDate, status)`               |
| Detalle del turno / cierre | `sales(sessionId, occurredAt)`                      |
| Ranking de productos       | `sale_lines(productId)` + join                      |
| Grilla del POS             | `products(siteId, isActive, categoryId, sortOrder)` |
| Cola de impresión          | `print_jobs(status, createdAt)`                     |
| Pendientes de sync         | `outbox_events(syncedAt, occurredAt)`               |

Con 200.000 ventas, el reporte diario toca sólo el subconjunto de la jornada — decenas de
miles de filas, milisegundos. Se valida con `EXPLAIN QUERY PLAN` en los tests de integración:
**si una consulta de reporte cae en `SCAN TABLE`, el test falla.** Los índices se testean.

## 5. Notas de implementación del schema

**`siteId` como clave de tenant sin relación explícita** en `Category`, `Product` y
`PriceList`. Es deliberado: en el MVP hay un único sitio y declarar la relación en ambas
direcciones agrega ruido sin beneficio. La integridad se garantiza en los repositorios, que
siempre filtran por el `siteId` del contexto. Cuando llegue el multi-sucursal (v2) se
convierten en relaciones formales con una migración trivial.

**Índices únicos parciales.** Prisma **no** soporta `WHERE` en `@@unique`. Los dos que el
diseño necesita se crean con SQL crudo dentro de la migración correspondiente:

```sql
CREATE UNIQUE INDEX ux_open_session_per_device
  ON cash_sessions(device_id) WHERE status = 'OPEN';

CREATE UNIQUE INDEX ux_default_price_list
  ON price_lists(site_id) WHERE is_default = 1;
```

Ambos se testean en el nivel de integración: se intenta violar la invariante y se verifica
que **la base** la rechace, no la aplicación.

**Enums en SQLite.** Se representan como `TEXT` con `CHECK`. Prisma lo maneja, pero conviene
recordarlo al escribir consultas crudas de reporte.

**Generación de IDs.** UUIDv7 se genera en la capa de aplicación (puerto `IdGenerator`), no
con `@default()`. Así el test puede inyectar un generador determinista y los IDs son
reproducibles.

## 6. Retención y crecimiento

Estimación: una venta ≈ 400 bytes con su línea. 1.500 ventas/noche × 200 noches/año ≈
300.000 registros/año ≈ **~150 MB/año**. SQLite lo maneja sin despeinarse.

Aun así se define política de archivado desde el diseño: a partir de los 24 meses, las ventas
se mueven a una base histórica `barpos-archive-YYYY.db` adjuntable bajo demanda para
reportes. La base operativa se mantiene chica y el arranque, rápido.
