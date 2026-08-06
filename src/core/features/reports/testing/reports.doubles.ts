import type { Page, Pagination } from '../../../shared/application/repository.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../shared/kernel/time/date-range.js';
import type {
  DailySummary,
  RangeSummaryDay,
  ReportsRepository,
  SessionHistoryRow,
  VoidRow,
} from '../application/ports/reports.repository.js';

export class FakeReportsRepository implements ReportsRepository {
  daily: DailySummary = {
    businessDate: new Date('2026-07-27T00:00:00Z'),
    saleCount: 0,
    totalCents: 0,
    cashTotalCents: 0,
    byPaymentMethod: [],
    byCategory: [],
    byProduct: [],
  };
  range: RangeSummaryDay[] = [];
  sessions: SessionHistoryRow[] = [];
  voids: VoidRow[] = [];
  lastRangeArg: DateRange | null = null;

  dailySummary(_siteId: SiteId, _businessDate: Date): Promise<DailySummary> {
    return Promise.resolve(this.daily);
  }

  rangeSummary(_siteId: SiteId, range: DateRange): Promise<readonly RangeSummaryDay[]> {
    this.lastRangeArg = range;
    return Promise.resolve(this.range);
  }

  sessionHistory(
    _siteId: SiteId,
    range: DateRange,
    pagination: Pagination,
  ): Promise<Page<SessionHistoryRow>> {
    this.lastRangeArg = range;
    return Promise.resolve({ items: this.sessions, total: this.sessions.length, ...pagination });
  }

  voidsReport(_siteId: SiteId, range: DateRange): Promise<readonly VoidRow[]> {
    this.lastRangeArg = range;
    return Promise.resolve(this.voids);
  }
}
