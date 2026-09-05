import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import {
  asId,
  type AuditLogId,
  type CashMovementId,
} from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashMovement, type CashMovementType } from '../../domain/cash-movement.entity.js';
import { CashErrors } from '../../domain/cash.errors.js';
import type { SessionAdminDependencies } from '../session/session-admin.deps.js';

export interface AddMovementInput {
  readonly actor: AuthSession;
  readonly type: CashMovementType;
  readonly amountCents: number;
  readonly reason: string;
}

export interface MovementSummary {
  readonly id: string;
  readonly type: CashMovementType;
  readonly amountCents: number;
  readonly reason: string;
  readonly createdAt: Date;
}

/** Movimiento de efectivo dentro de un turno abierto: ingreso, retiro o gasto. */
export class AddMovementUseCase implements UseCase<AddMovementInput, MovementSummary> {
  constructor(private readonly deps: SessionAdminDependencies) {}

  async execute(input: AddMovementInput): Promise<Result<MovementSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const session = await this.deps.cashSessions.findOpenByDevice(this.deps.deviceId);
      if (session === null) {
        return err(CashErrors.noOpenSession(this.deps.deviceId));
      }
      session.assertOpen();

      // Retiros y gastos sacan plata del cajon fisico: no puede pedirse mas
      // de lo que hay ahora mismo (efectivo esperado, ya descontando lo que
      // se retiro antes en este mismo turno). Ingresos y ajustes no bajan el
      // cajon, asi que no tienen este limite.
      if (input.type === 'WITHDRAWAL' || input.type === 'EXPENSE') {
        const totals = await this.deps.cashSessions.totalsOf(session.id);
        const available = session.peek(totals);
        if (input.amountCents > available.cents) {
          return err(CashErrors.insufficientCash(available.cents, input.amountCents));
        }
      }

      const now = this.deps.clock.now();
      const movement = CashMovement.create({
        id: asId<CashMovementId>(this.deps.ids.next()),
        sessionId: session.id,
        type: input.type,
        amount: Money.fromCents(input.amountCents),
        reason: input.reason,
        userId: input.actor.userId,
        now,
      });

      await this.deps.cashSessions.addMovement(movement);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CASH_MOVEMENT,
        entityType: 'CashSession',
        entityId: session.id,
        metadata: { type: movement.type, amountCents: input.amountCents, reason: movement.reason },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok({
        id: movement.id,
        type: movement.type,
        amountCents: input.amountCents,
        reason: movement.reason,
        createdAt: movement.createdAt,
      });
    });
  }
}
