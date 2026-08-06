import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import { asId, type AuditLogId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashErrors } from '../../domain/cash.errors.js';
import type { SessionAdminDependencies } from './session-admin.deps.js';

export interface CloseCashSessionInput {
  readonly actor: AuthSession;
  readonly countedCents: number;
  readonly note?: string | null;
}

export interface CashSessionCloseResult {
  readonly sessionId: string;
  readonly expectedCents: number;
  readonly countedCents: number;
  readonly differenceCents: number;
}

/**
 * Cierre con arqueo ciego: el cajero informa lo que conto sin ver lo que el
 * sistema espera (docs/04). El esperado se calcula por consulta agregada, no
 * reconstruyendo cada venta del turno (CQRS-lite, docs/01 seccion 5.4).
 */
export class CloseCashSessionUseCase implements UseCase<
  CloseCashSessionInput,
  CashSessionCloseResult
> {
  constructor(private readonly deps: SessionAdminDependencies) {}

  async execute(input: CloseCashSessionInput): Promise<Result<CashSessionCloseResult, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const session = await this.deps.cashSessions.findOpenByDevice(this.deps.deviceId);
      if (session === null) {
        return err(CashErrors.noOpenSession(this.deps.deviceId));
      }

      const totals = await this.deps.cashSessions.totalsOf(session.id);
      const now = this.deps.clock.now();

      const result = session.close({
        counted: Money.fromCents(input.countedCents),
        totals,
        closedById: input.actor.userId,
        now,
        ...(input.note === undefined ? {} : { note: input.note }),
        differenceThreshold: Money.fromCents(this.deps.differenceThresholdCents),
      });

      await this.deps.cashSessions.save(session);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CASH_CLOSED,
        entityType: 'CashSession',
        entityId: session.id,
        metadata: {
          expectedCents: result.expected.cents,
          countedCents: result.counted.cents,
          differenceCents: result.difference.cents,
          by: input.actor.username,
        },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok({
        sessionId: session.id,
        expectedCents: result.expected.cents,
        countedCents: result.counted.cents,
        differenceCents: result.difference.cents,
      });
    });
  }
}
