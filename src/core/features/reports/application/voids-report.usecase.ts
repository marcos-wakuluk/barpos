import type { UseCase } from '../../../shared/application/use-case.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { ReportsRepository, VoidRow } from './ports/reports.repository.js';

export interface VoidsReportInput {
  readonly from: Date;
  readonly to: Date;
}

/**
 * Reporte de anulaciones (docs/07, R-06). Es el que le habla directo al dueno:
 * vender, embolsar y anular deja rastro aca (docs/07, seccion 6).
 */
export class VoidsReportUseCase implements UseCase<VoidsReportInput, readonly VoidRow[]> {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(input: VoidsReportInput): Promise<Result<readonly VoidRow[], AppError>> {
    const range = DateRange.of(input.from, input.to);
    return ok(await this.reports.voidsReport(this.siteId, range));
  }
}
