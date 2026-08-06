import type { UseCase } from '../../../../shared/application/use-case.js';
import type { DeviceId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { CashSessionRepository } from '../../domain/ports/cash-session.repository.js';
import type { MovementSummary } from './add-movement.usecase.js';

export class ListMovementsUseCase implements UseCase<void, readonly MovementSummary[]> {
  constructor(
    private readonly cashSessions: CashSessionRepository,
    private readonly deviceId: DeviceId,
  ) {}

  async execute(): Promise<Result<readonly MovementSummary[], AppError>> {
    const session = await this.cashSessions.findOpenByDevice(this.deviceId);
    if (session === null) {
      return ok([]);
    }
    const movements = await this.cashSessions.listMovements(session.id);
    return ok(
      movements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        amountCents: movement.amount.cents,
        reason: movement.reason,
        createdAt: movement.createdAt,
      })),
    );
  }
}
