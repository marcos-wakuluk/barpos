import type { SaleSummary } from '@core/features/sales/application/register-sale/sale-summary.js';
import type { SaleSummaryDto } from '@contracts/dto/sales.dto.js';

export const toSaleDto = (sale: SaleSummary): SaleSummaryDto => ({
  id: sale.id,
  saleNumber: sale.saleNumber,
  totalCents: sale.totalCents,
  cashTotalCents: sale.cashTotalCents,
  changeCents: sale.changeCents,
  lines: sale.lines.map((line) => ({
    productId: line.productId,
    productName: line.productName,
    quantity: line.quantity,
    unitCents: line.unitCents,
    totalCents: line.totalCents,
  })),
  payments: sale.payments.map((payment) => ({ ...payment })),
  occurredAt: sale.occurredAt.toISOString(),
});
