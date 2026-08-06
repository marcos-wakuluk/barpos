import type { Page, Pagination } from '../../../../shared/application/repository.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../../shared/kernel/time/date-range.js';

export interface PaymentMethodTotal {
  readonly method: string;
  readonly amountCents: number;
}

export interface RankingRow {
  readonly name: string;
  readonly quantity: number;
  readonly totalCents: number;
}

export interface DailySummary {
  readonly businessDate: Date;
  readonly saleCount: number;
  readonly totalCents: number;
  readonly cashTotalCents: number;
  readonly byPaymentMethod: readonly PaymentMethodTotal[];
  readonly byCategory: readonly RankingRow[];
  readonly byProduct: readonly RankingRow[];
}

export interface RangeSummaryDay {
  readonly businessDate: Date;
  readonly saleCount: number;
  readonly totalCents: number;
}

export interface SessionHistoryRow {
  readonly sessionId: string;
  readonly sessionNumber: number;
  readonly businessDate: Date;
  readonly openedAt: Date;
  readonly closedAt: Date | null;
  readonly expectedCents: number | null;
  readonly countedCents: number | null;
  readonly differenceCents: number | null;
}

export interface VoidRow {
  readonly saleId: string;
  readonly originalSaleId: string | null;
  readonly saleNumber: number;
  readonly totalCents: number;
  readonly reason: string | null;
  readonly authorizedByName: string | null;
  readonly cashierName: string;
  readonly occurredAt: Date;
}

/**
 * Capa de lectura CQRS-lite (docs/01, seccion 5.4): consultas directas sobre
 * la base, sin pasar por los agregados de dominio. Reconstruir cada venta del
 * mes para sumar un total seria absurdo; lo que el reporte necesita es la
 * suma, no el agregado.
 */
export interface ReportsRepository {
  dailySummary(siteId: SiteId, businessDate: Date): Promise<DailySummary>;
  rangeSummary(siteId: SiteId, range: DateRange): Promise<readonly RangeSummaryDay[]>;
  sessionHistory(
    siteId: SiteId,
    range: DateRange,
    pagination: Pagination,
  ): Promise<Page<SessionHistoryRow>>;
  voidsReport(siteId: SiteId, range: DateRange): Promise<readonly VoidRow[]>;
}
