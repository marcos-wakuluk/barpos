/**
 * Catalogo de permisos. Strings estables: viajan en la columna `permissions`
 * del rol y no se pueden renombrar sin migracion.
 */
export const Permission = {
  // Ventas
  SALE_REGISTER: 'sale.register',
  SALE_VOID_OWN: 'sale.void.own',
  SALE_VOID_ANY: 'sale.void.any',
  SALE_DISCOUNT: 'sale.discount',
  SALE_REPRINT: 'sale.reprint',

  // Caja
  CASH_OPEN: 'cash.open',
  CASH_CLOSE: 'cash.close',
  CASH_MOVEMENT: 'cash.movement',
  CASH_FORCE_CLOSE: 'cash.forceClose',

  // Catalogo
  CATALOG_READ: 'catalog.read',
  CATALOG_WRITE: 'catalog.write',
  CATALOG_PRICE: 'catalog.price',
  CATALOG_STOCK: 'catalog.stock',

  // Reportes
  REPORT_READ: 'report.read',
  REPORT_EXPORT: 'report.export',

  // Administracion
  USER_MANAGE: 'user.manage',
  SETTINGS_MANAGE: 'settings.manage',
  BACKUP_MANAGE: 'backup.manage',
  AUDIT_READ: 'audit.read',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(Permission);

/** Comodin del rol ADMIN. Evita tener que tocar el seed cada vez que se agrega un permiso. */
export const WILDCARD_PERMISSION = '*';

/** Usuario administrador creado por el provisionamiento. */
export const ADMIN_USERNAME = 'admin';

export const SystemRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  CASHIER: 'CASHIER',
  BARMAN: 'BARMAN',
} as const;

export type SystemRole = (typeof SystemRole)[keyof typeof SystemRole];

/**
 * Permisos por rol de sistema.
 *
 * El cajero puede vender y deshacer lo propio dentro de la ventana de gracia,
 * pero **no** puede anular una venta anterior ni cerrar la caja: ese es
 * justamente el control que compra el dueno (doc 04, seccion 5).
 */
export const SYSTEM_ROLE_PERMISSIONS: Readonly<Record<SystemRole, readonly string[]>> = {
  ADMIN: [WILDCARD_PERMISSION],
  MANAGER: [
    Permission.SALE_REGISTER,
    Permission.SALE_VOID_OWN,
    Permission.SALE_VOID_ANY,
    Permission.SALE_DISCOUNT,
    Permission.SALE_REPRINT,
    Permission.CASH_OPEN,
    Permission.CASH_CLOSE,
    Permission.CASH_MOVEMENT,
    Permission.CATALOG_READ,
    Permission.CATALOG_WRITE,
    Permission.CATALOG_STOCK,
    Permission.REPORT_READ,
    Permission.REPORT_EXPORT,
    Permission.AUDIT_READ,
  ],
  CASHIER: [
    Permission.SALE_REGISTER,
    Permission.SALE_VOID_OWN,
    Permission.SALE_REPRINT,
    Permission.CASH_OPEN,
    Permission.CATALOG_READ,
  ],
  BARMAN: [
    Permission.SALE_REGISTER,
    Permission.SALE_VOID_OWN,
    Permission.CATALOG_READ,
    Permission.CATALOG_STOCK,
  ],
};
