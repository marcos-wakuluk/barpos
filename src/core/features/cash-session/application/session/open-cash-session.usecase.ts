import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import { asId, type AuditLogId, type CashSessionId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashSession } from '../../domain/cash-session.entity.js';
import { CashErrors } from '../../domain/cash.errors.js';
import type { SessionAdminDependencies } from './session-admin.deps.js';
import { toCashSessionSummary, type CashSessionSummary } from './cash-session-summary.js';

export interface OpenCashSessionInput {
  readonly actor: AuthSession;
  readonly openingCents: number;
}

/**
 * Abre el turno del puesto. Solo puede haber una caja abierta por dispositivo
 * a la vez (docs/03, indice unico parcial) — se verifica aca antes de escribir
 * y el indice de la base es el respaldo definitivo contra una carrera.
 */
export class OpenCashSessionUseCase implements UseCase<OpenCashSessionInput, CashSessionSummary> {
  constructor(private readonly deps: SessionAdminDependencies) {}

  async execute(input: OpenCashSessionInput): Promise<Result<CashSessionSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const open = await this.deps.cashSessions.findOpenByDevice(this.deps.deviceId);
      if (open !== null) {
        return err(CashErrors.sessionAlreadyOpen(open.id));
      }

      const now = this.deps.clock.now();
      const sessionNumber = await this.deps.cashSessions.nextSessionNumber(this.deps.deviceId);
      const session = CashSession.open({
        id: asId<CashSessionId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        deviceId: this.deps.deviceId,
        sessionNumber,
        businessDate: startOfDay(now),
        openedById: input.actor.userId,
        openingFloat: Money.fromCents(input.openingCents),
        now,
      });

      await this.deps.cashSessions.save(session);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CASH_OPENED,
        entityType: 'CashSession',
        entityId: session.id,
        metadata: { sessionNumber, openingCents: input.openingCents, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toCashSessionSummary(session));
    });
  }
}

const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
