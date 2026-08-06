import type { SaleSummary } from '@core/features/sales/application/register-sale/sale-summary.js';
import type { TicketData } from '@core/features/printing/domain/ticket-data.js';
import type { TicketTemplate } from '@core/features/printing/domain/ticket-template.js';

/** Arma los datos de ticket a partir de la venta ya registrada y la plantilla activa. */
export const toTicketData = (
  sale: SaleSummary,
  template: TicketTemplate,
  cashierName: string,
): TicketData => ({
  header: template.header,
  footer: template.footer,
  saleNumber: sale.saleNumber,
  occurredAt: sale.occurredAt,
  cashierName,
  showTime: template.showTime,
  showCashier: template.showCashier,
  lines: sale.lines.map((line) => ({
    name: line.productName,
    quantity: line.quantity,
    unitCents: line.unitCents,
    totalCents: line.totalCents,
  })),
  subtotalCents: sale.totalCents,
  discountCents: 0,
  totalCents: sale.totalCents,
  payments: sale.payments.map((payment) => ({ ...payment })),
  changeCents: sale.changeCents,
});
