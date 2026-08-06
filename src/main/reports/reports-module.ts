import { DailySummaryUseCase } from '@core/features/reports/application/daily-summary.usecase.js';
import { RangeSummaryUseCase } from '@core/features/reports/application/range-summary.usecase.js';
import { SessionHistoryUseCase } from '@core/features/reports/application/session-history.usecase.js';
import { VoidsReportUseCase } from '@core/features/reports/application/voids-report.usecase.js';
import type { SiteId } from '@core/shared/kernel/branded-id.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface ReportsModule {
  readonly dailySummary: DailySummaryUseCase;
  readonly rangeSummary: RangeSummaryUseCase;
  readonly sessionHistory: SessionHistoryUseCase;
  readonly voidsReport: VoidsReportUseCase;
}

export const createReportsModule = (container: DomainContainer, siteId: SiteId): ReportsModule => {
  const { reports } = container.repositories;
  return {
    dailySummary: new DailySummaryUseCase(reports, siteId),
    rangeSummary: new RangeSummaryUseCase(reports, siteId),
    sessionHistory: new SessionHistoryUseCase(reports, siteId),
    voidsReport: new VoidsReportUseCase(reports, siteId),
  };
};
