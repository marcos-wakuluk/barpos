import type { UseCase } from '../../../shared/application/use-case.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { RangeSummaryDay, ReportsRepository } from './ports/reports.repository.js';

export interface RangeSummaryInput {
  readonly from: Date;
  readonly to: Date;
}

/** Reporte por rango de fechas (docs/07, R-03). */
export class RangeSummaryUseCase implements UseCase<RangeSummaryInput, readonly RangeSummaryDay[]> {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(input: RangeSummaryInput): Promise<Result<readonly RangeSummaryDay[], AppError>> {
    const range = DateRange.of(input.from, input.to);
    return ok(await this.reports.rangeSummary(this.siteId, range));
  }
}
