import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { CashSessionRepository } from '../../domain/ports/cash-session.repository.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import { toCashSessionSummary, type CashSessionSummary } from './cash-session-summary.js';

const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Sesiones abiertas de dias anteriores: quedaron asi por un cuelgue o un corte de luz. */
export class ListOrphanSessionsUseCase implements UseCase<void, readonly CashSessionSummary[]> {
  constructor(
    private readonly cashSessions: CashSessionRepository,
    private readonly clock: Clock,
    private readonly siteId: SiteId,
  ) {}

  async execute(): Promise<Result<readonly CashSessionSummary[], AppError>> {
    const sessions = await this.cashSessions.findOrphanSessions(
      this.siteId,
      startOfDay(this.clock.now()),
    );
    return ok(sessions.map(toCashSessionSummary));
  }
}
