import type { UseCase } from '../../../shared/application/use-case.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import type { DailySummary, ReportsRepository } from './ports/reports.repository.js';

export interface DailySummaryInput {
  readonly businessDate: Date;
}

/** Reporte de la jornada (docs/07, R-02): el primero que mira el dueno al cerrar. */
export class DailySummaryUseCase implements UseCase<DailySummaryInput, DailySummary> {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(input: DailySummaryInput): Promise<Result<DailySummary, AppError>> {
    return ok(await this.reports.dailySummary(this.siteId, input.businessDate));
  }
}
