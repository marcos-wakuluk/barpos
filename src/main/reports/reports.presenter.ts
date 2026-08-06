import type {
  DailySummary,
  SessionHistoryRow,
  VoidRow,
} from '@core/features/reports/application/ports/reports.repository.js';
import type { Page } from '@core/shared/application/repository.js';
import type {
  DailySummaryDto,
  SessionHistoryPageDto,
  VoidRowDto,
} from '@contracts/dto/reports.dto.js';

export const toDailySummaryDto = (summary: DailySummary): DailySummaryDto => ({
  businessDate: summary.businessDate.toISOString(),
  saleCount: summary.saleCount,
  totalCents: summary.totalCents,
  cashTotalCents: summary.cashTotalCents,
  byPaymentMethod: summary.byPaymentMethod.map((row) => ({ ...row })),
  byCategory: summary.byCategory.map((row) => ({ ...row })),
  byProduct: summary.byProduct.map((row) => ({ ...row })),
});

export const toSessionHistoryPageDto = (page: Page<SessionHistoryRow>): SessionHistoryPageDto => ({
  items: page.items.map((row) => ({
    sessionId: row.sessionId,
    sessionNumber: row.sessionNumber,
    businessDate: row.businessDate.toISOString(),
    openedAt: row.openedAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null,
    expectedCents: row.expectedCents,
    countedCents: row.countedCents,
    differenceCents: row.differenceCents,
  })),
  total: page.total,
  offset: page.offset,
  limit: page.limit,
});

export const toVoidRowDto = (row: VoidRow): VoidRowDto => ({
  saleId: row.saleId,
  originalSaleId: row.originalSaleId,
  saleNumber: row.saleNumber,
  totalCents: row.totalCents,
  reason: row.reason,
  authorizedByName: row.authorizedByName,
  cashierName: row.cashierName,
  occurredAt: row.occurredAt.toISOString(),
});
