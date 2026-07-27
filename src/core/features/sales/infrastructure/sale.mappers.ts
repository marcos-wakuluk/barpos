import type {
  PaymentRow,
  SaleLineRow,
  SaleWithRelationsRow,
} from '../../../shared/infrastructure/prisma/rows.js';
import {
  asId,
  type CashSessionId,
  type DeviceId,
  type PaymentId,
  type ProductId,
  type SaleId,
  type SaleLineId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { PaymentMethod } from '../domain/payment.vo.js';
import { Sale, SaleStatus, SaleType } from '../domain/sale.entity.js';

const PAYMENT_METHODS = new Set<string>(Object.values(PaymentMethod));

const toMethod = (raw: string): PaymentMethod =>
  PAYMENT_METHODS.has(raw) ? (raw as PaymentMethod) : PaymentMethod.OTHER;

const toType = (raw: string): SaleType => (raw === SaleType.VOID ? SaleType.VOID : SaleType.SALE);

const toStatus = (raw: string): SaleStatus =>
  raw === SaleStatus.VOIDED ? SaleStatus.VOIDED : SaleStatus.COMPLETED;

export const toSale = (row: SaleWithRelationsRow): Sale =>
  Sale.fromSnapshot({
    id: asId<SaleId>(row.id),
    siteId: asId<SiteId>(row.siteId),
    deviceId: asId<DeviceId>(row.deviceId),
    sessionId: asId<CashSessionId>(row.sessionId),
    saleNumber: row.saleNumber,
    businessDate: row.businessDate,
    cashierId: asId<UserId>(row.cashierId),
    type: toType(row.type),
    status: toStatus(row.status),
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    totalCents: row.totalCents,
    occurredAt: row.occurredAt,
    voidsSaleId: row.voidsSaleId === null ? null : asId<SaleId>(row.voidsSaleId),
    voidReason: row.voidReason,
    authorizedById: row.authorizedById === null ? null : asId<UserId>(row.authorizedById),
    clientRequestId: row.clientRequestId,
    lines: [...row.lines]
      .sort((a, b) => a.lineOrder - b.lineOrder)
      .map((line) => ({
        id: asId<SaleLineId>(line.id),
        productId: asId<ProductId>(line.productId),
        productName: line.productName,
        categoryName: line.categoryName,
        unitCents: line.unitCents,
        quantity: line.quantity,
        discountCents: line.discountCents,
        totalCents: line.totalCents,
        lineOrder: line.lineOrder,
      })),
    payments: row.payments.map((payment) => ({
      id: asId<PaymentId>(payment.id),
      method: toMethod(payment.method),
      amountCents: payment.amountCents,
      tenderedCents: payment.tenderedCents,
      changeCents: payment.changeCents,
      reference: payment.reference,
    })),
  });

export interface SaleInsertData {
  readonly sale: Omit<SaleWithRelationsRow, 'lines' | 'payments'>;
  readonly lines: readonly SaleLineRow[];
  readonly payments: readonly PaymentRow[];
}

/** Aplana el agregado para insertarlo. Los totales se persisten ya calculados. */
export const fromSale = (sale: Sale): SaleInsertData => {
  const s = sale.toSnapshot();
  return {
    sale: {
      id: s.id,
      siteId: s.siteId,
      deviceId: s.deviceId,
      sessionId: s.sessionId,
      saleNumber: s.saleNumber,
      businessDate: s.businessDate,
      type: s.type,
      status: s.status,
      subtotalCents: s.subtotalCents,
      discountCents: s.discountCents,
      totalCents: s.totalCents,
      priceListId: null,
      cashierId: s.cashierId,
      occurredAt: s.occurredAt,
      voidsSaleId: s.voidsSaleId,
      voidReason: s.voidReason,
      authorizedById: s.authorizedById,
      clientRequestId: s.clientRequestId,
    },
    lines: s.lines.map((line) => ({ ...line, saleId: s.id })),
    payments: s.payments.map((payment) => ({ ...payment, saleId: s.id })),
  };
};
