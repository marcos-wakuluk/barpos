import type { UseCase } from '../../../shared/application/use-case.js';
import type { Page, Pagination } from '../../../shared/application/repository.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { ReportsRepository, SessionHistoryRow } from './ports/reports.repository.js';

export interface SessionHistoryInput {
  readonly from: Date;
  readonly to: Date;
  readonly pagination?: Pagination;
}

/** Historial de sesiones y diferencias de arqueo (docs/07, R-05). */
export class SessionHistoryUseCase implements UseCase<
  SessionHistoryInput,
  Page<SessionHistoryRow>
> {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(input: SessionHistoryInput): Promise<Result<Page<SessionHistoryRow>, AppError>> {
    const range = DateRange.of(input.from, input.to);
    const pagination = input.pagination ?? { offset: 0, limit: 50 };
    return ok(await this.reports.sessionHistory(this.siteId, range, pagination));
  }
}
