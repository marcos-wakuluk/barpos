import type { UseCase } from '../../../../shared/application/use-case.js';
import type { DeviceId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { CashSessionRepository } from '../../domain/ports/cash-session.repository.js';
import { CashErrors } from '../../domain/cash.errors.js';

export interface CashPeek {
  readonly sessionId: string;
  readonly expectedCents: number;
  /** Neto de transferencias del turno: no toca el cajon, es para conciliar aparte. */
  readonly transferCents: number;
}

/** Corte X: foto de control que no cierra el turno (docs/07, K-07). */
export class PeekCashSessionUseCase implements UseCase<void, CashPeek> {
  constructor(
    private readonly cashSessions: CashSessionRepository,
    private readonly deviceId: DeviceId,
  ) {}

  async execute(): Promise<Result<CashPeek, AppError>> {
    const session = await this.cashSessions.findOpenByDevice(this.deviceId);
    if (session === null) {
      return err(CashErrors.noOpenSession(this.deviceId));
    }

    const totals = await this.cashSessions.totalsOf(session.id);
    return ok({
      sessionId: session.id,
      expectedCents: session.peek(totals).cents,
      transferCents: totals.transferSales.cents,
    });
  }
}
