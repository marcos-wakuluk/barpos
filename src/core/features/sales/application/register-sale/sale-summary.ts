import type { SaleId } from '../../../../shared/kernel/branded-id.js';
import type { Sale } from '../../domain/sale.entity.js';

export interface SaleLineSummary {
  readonly productId: string;
  readonly productName: string;
  readonly quantity: number;
  readonly unitCents: number;
  readonly totalCents: number;
}

export interface SalePaymentSummary {
  readonly method: string;
  readonly amountCents: number;
}

export interface SaleSummary {
  readonly id: SaleId;
  readonly saleNumber: number;
  readonly totalCents: number;
  readonly cashTotalCents: number;
  readonly changeCents: number;
  readonly lines: readonly SaleLineSummary[];
  readonly payments: readonly SalePaymentSummary[];
  readonly occurredAt: Date;
}

export const toSaleSummary = (sale: Sale): SaleSummary => ({
  id: sale.id,
  saleNumber: sale.identity.saleNumber,
  totalCents: sale.total.cents,
  cashTotalCents: sale.cashTotal.cents,
  changeCents: Math.max(
    0,
    ...sale.payments.filter((p) => p.isCash).map((p) => p.change?.cents ?? 0),
  ),
  lines: sale.lines.map((line) => ({
    productId: line.productId,
    productName: line.productName,
    quantity: line.quantity,
    unitCents: line.unitPrice.cents,
    totalCents: line.total.cents,
  })),
  payments: sale.payments.map((payment) => ({
    method: payment.method,
    amountCents: payment.amount.cents,
  })),
  occurredAt: sale.occurredAt,
});
