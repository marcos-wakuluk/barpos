import type { AuditLogId, SiteId, UserId } from '../../../shared/kernel/branded-id.js';

/**
 * Acciones auditadas. Strings estables: quedan escritos en la base para siempre.
 *
 * La auditoria no es un extra de cumplimiento: es la funcionalidad que el dueno
 * del boliche esta comprando. Anular una venta, cambiar un precio o cerrar una
 * caja con diferencia son exactamente los movimientos que quiere poder revisar.
 */
export const AuditAction = {
  USER_LOGIN: 'user.login',
  USER_LOGIN_FAILED: 'user.login.failed',
  USER_LOGOUT: 'user.logout',
  USER_AUTHORIZED: 'user.authorized',
  USER_LOCKED: 'user.locked',
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_PIN_CHANGED: 'user.pin.changed',
  USER_DEACTIVATED: 'user.deactivated',

  PRODUCT_CREATED: 'product.created',
  PRODUCT_UPDATED: 'product.updated',
  PRODUCT_PRICE_CHANGED: 'product.price.changed',
  PRODUCT_STOCK_CHANGED: 'product.stock.changed',
  PRODUCT_ARCHIVED: 'product.archived',
  CATEGORY_CREATED: 'category.created',
  CATEGORY_UPDATED: 'category.updated',
  CATEGORY_ARCHIVED: 'category.archived',

  CASH_OPENED: 'cash.opened',
  CASH_CLOSED: 'cash.closed',
  CASH_FORCE_CLOSED: 'cash.forceClosed',
  CASH_MOVEMENT: 'cash.movement',

  SALE_VOIDED: 'sale.voided',
  SALE_DISCOUNTED: 'sale.discounted',

  SETTINGS_CHANGED: 'settings.changed',
  BACKUP_CREATED: 'backup.created',
  BACKUP_RESTORED: 'backup.restored',
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export interface AuditEntry {
  readonly id: AuditLogId;
  readonly siteId: SiteId;
  readonly userId: UserId | null;
  readonly action: AuditAction;
  readonly entityType: string | null;
  readonly entityId: string | null;
  readonly metadata: Readonly<Record<string, unknown>> | null;
  readonly deviceName: string | null;
  readonly createdAt: Date;
}
