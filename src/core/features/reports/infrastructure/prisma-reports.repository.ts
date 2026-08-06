import {
  normalizePagination,
  type Page,
  type Pagination,
} from '../../../shared/application/repository.js';
import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../shared/kernel/time/date-range.js';
import type {
  DailySummary,
  RangeSummaryDay,
  ReportsRepository,
  SessionHistoryRow,
  VoidRow,
} from '../application/ports/reports.repository.js';

export class PrismaReportsRepository implements ReportsRepository {
  constructor(private readonly context: PrismaContext) {}

  async dailySummary(siteId: SiteId, businessDate: Date): Promise<DailySummary> {
    const where = { siteId, businessDate, status: 'COMPLETED' } as const;
    const client = this.context.client;

    const [totals, saleCount, byPaymentMethod, byCategory, byProduct] = await Promise.all([
      client.sale.aggregate({ where, _sum: { totalCents: true } }),
      client.sale.count({ where: { ...where, type: 'SALE' } }),
      client.payment.groupBy({
        by: ['method'],
        where: { sale: where },
        _sum: { amountCents: true },
      }),
      client.saleLine.groupBy({
        by: ['categoryName'],
        where: { sale: where },
        _sum: { quantity: true, totalCents: true },
        orderBy: { _sum: { totalCents: 'desc' } },
      }),
      client.saleLine.groupBy({
        by: ['productName'],
        where: { sale: where },
        _sum: { quantity: true, totalCents: true },
        orderBy: { _sum: { totalCents: 'desc' } },
      }),
    ]);

    const cash = byPaymentMethod.find((row) => row.method === 'CASH');

    return {
      businessDate,
      saleCount,
      totalCents: totals._sum.totalCents ?? 0,
      cashTotalCents: cash?._sum.amountCents ?? 0,
      byPaymentMethod: byPaymentMethod.map((row) => ({
        method: row.method,
        amountCents: row._sum.amountCents ?? 0,
      })),
      byCategory: byCategory.map((row) => ({
        name: row.categoryName,
        quantity: row._sum.quantity ?? 0,
        totalCents: row._sum.totalCents ?? 0,
      })),
      byProduct: byProduct.map((row) => ({
        name: row.productName,
        quantity: row._sum.quantity ?? 0,
        totalCents: row._sum.totalCents ?? 0,
      })),
    };
  }

  async rangeSummary(siteId: SiteId, range: DateRange): Promise<readonly RangeSummaryDay[]> {
    const client = this.context.client;
    const inRange = {
      siteId,
      status: 'COMPLETED',
      businessDate: { gte: range.from, lt: range.to },
    };

    const [sums, counts] = await Promise.all([
      client.sale.groupBy({
        by: ['businessDate'],
        where: inRange,
        _sum: { totalCents: true },
        orderBy: { businessDate: 'asc' },
      }),
      client.sale.groupBy({
        by: ['businessDate'],
        where: { ...inRange, type: 'SALE' },
        _count: true,
      }),
    ]);

    const countByDay = new Map(counts.map((row) => [row.businessDate.getTime(), row._count]));

    return sums.map((row) => ({
      businessDate: row.businessDate,
      totalCents: row._sum.totalCents ?? 0,
      saleCount: countByDay.get(row.businessDate.getTime()) ?? 0,
    }));
  }

  async sessionHistory(
    siteId: SiteId,
    range: DateRange,
    pagination: Pagination,
  ): Promise<Page<SessionHistoryRow>> {
    const { offset, limit } = normalizePagination(pagination);
    const where = { siteId, businessDate: { gte: range.from, lt: range.to } };
    const client = this.context.client;

    const [rows, total] = await Promise.all([
      client.cashSession.findMany({
        where,
        orderBy: { businessDate: 'desc' },
        skip: offset,
        take: limit,
      }),
      client.cashSession.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        sessionId: row.id,
        sessionNumber: row.sessionNumber,
        businessDate: row.businessDate,
        openedAt: row.openedAt,
        closedAt: row.closedAt,
        expectedCents: row.expectedCents,
        countedCents: row.countedCents,
        differenceCents: row.differenceCents,
      })),
      total,
      offset,
      limit,
    };
  }

  async voidsReport(siteId: SiteId, range: DateRange): Promise<readonly VoidRow[]> {
    const rows = await this.context.client.sale.findMany({
      where: { siteId, type: 'VOID', occurredAt: { gte: range.from, lt: range.to } },
      orderBy: { occurredAt: 'desc' },
      include: {
        voidsSale: { include: { cashier: true } },
        authorizedBy: true,
      },
    });

    return rows.map((row) => ({
      saleId: row.id,
      originalSaleId: row.voidsSaleId,
      saleNumber: row.saleNumber,
      totalCents: row.totalCents,
      reason: row.voidReason,
      authorizedByName: row.authorizedBy?.fullName ?? null,
      cashierName: row.voidsSale?.cashier.fullName ?? '',
      occurredAt: row.occurredAt,
    }));
  }
}
