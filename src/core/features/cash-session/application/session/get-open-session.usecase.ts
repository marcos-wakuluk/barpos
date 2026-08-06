import type { UseCase } from '../../../../shared/application/use-case.js';
import type { DeviceId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { CashSessionRepository } from '../../domain/ports/cash-session.repository.js';
import { toCashSessionSummary, type CashSessionSummary } from './cash-session-summary.js';

export class GetOpenSessionUseCase implements UseCase<void, CashSessionSummary | null> {
  constructor(
    private readonly cashSessions: CashSessionRepository,
    private readonly deviceId: DeviceId,
  ) {}

  async execute(): Promise<Result<CashSessionSummary | null, AppError>> {
    const session = await this.cashSessions.findOpenByDevice(this.deviceId);
    return ok(session === null ? null : toCashSessionSummary(session));
  }
}
