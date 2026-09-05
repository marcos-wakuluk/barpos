/**
 * Formas de fila tal como salen de la base.
 *
 * Se declaran a mano y no se importan de Prisma a proposito: asi los mappers son
 * funciones puras, testeables y compilables sin el cliente generado, y la capa de
 * dominio queda a un paso de distancia del ORM.
 *
 * La deriva contra el schema no queda suelta: cada repositorio asigna el
 * resultado de Prisma a estos tipos, asi que un cambio de schema rompe la
 * compilacion ahi mismo, que es donde corresponde.
 */

export interface UserRow {
  id: string;
  siteId: string;
  fullName: string;
  username: string;
  pinHash: string;
  roleId: string;
  isActive: boolean;
  failedLogins: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
}

export interface RoleRow {
  id: string;
  name: string;
  isSystem: boolean;
  permissions: string;
}

export interface CategoryRow {
  id: string;
  siteId: string;
  name: string;
  color: string;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  deletedAt: Date | null;
}

export interface ProductRow {
  id: string;
  siteId: string;
  categoryId: string;
  name: string;
  shortName: string | null;
  sku: string | null;
  priceCents: number;
  color: string | null;
  icon: string | null;
  imagePath: string | null;
  sortOrder: number;
  isActive: boolean;
  isFavorite: boolean;
  trackStock: boolean;
  stockQty: number | null;
  deletedAt: Date | null;
}

export interface CashSessionRow {
  id: string;
  siteId: string;
  deviceId: string;
  sessionNumber: number;
  businessDate: Date;
  status: string;
  openedById: string;
  openedAt: Date;
  openingCents: number;
  closedById: string | null;
  closedAt: Date | null;
  countedCents: number | null;
  expectedCents: number | null;
  differenceCents: number | null;
  closingNote: string | null;
}

export interface CashMovementRow {
  id: string;
  sessionId: string;
  type: string;
  amountCents: number;
  reason: string;
  userId: string;
  createdAt: Date;
}

export interface SaleLineRow {
  id: string;
  saleId: string;
  productId: string;
  productName: string;
  categoryName: string;
  unitCents: number;
  quantity: number;
  discountCents: number;
  totalCents: number;
  lineOrder: number;
}

export interface PaymentRow {
  id: string;
  saleId: string;
  method: string;
  amountCents: number;
  tenderedCents: number | null;
  changeCents: number | null;
  reference: string | null;
}

export interface SaleRow {
  id: string;
  siteId: string;
  deviceId: string;
  sessionId: string;
  saleNumber: number;
  businessDate: Date;
  type: string;
  status: string;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  priceListId: string | null;
  cashierId: string;
  occurredAt: Date;
  voidsSaleId: string | null;
  voidReason: string | null;
  authorizedById: string | null;
  clientRequestId: string | null;
}

export interface SaleWithRelationsRow extends SaleRow {
  lines: SaleLineRow[];
  payments: PaymentRow[];
}
