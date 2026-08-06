import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type CashSessionId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashErrors } from '../../domain/cash.errors.js';
import type { SessionAdminDependencies } from './session-admin.deps.js';
import { toCashSessionSummary, type CashSessionSummary } from './cash-session-summary.js';

export interface ForceCloseSessionInput {
  readonly actor: AuthSession;
  readonly sessionId: CashSessionId;
  readonly reason: string;
}

/**
 * Cierre forzado por un administrador ante una sesion huerfana: un crash o un
 * corte de luz que dejo el turno anterior sin cerrar (docs/07, K-06). Solo deja
 * constancia del motivo; no calcula arqueo, porque nadie conto el efectivo.
 */
export class ForceCloseSessionUseCase implements UseCase<
  ForceCloseSessionInput,
  CashSessionSummary
> {
  constructor(private readonly deps: SessionAdminDependencies) {}

  async execute(input: ForceCloseSessionInput): Promise<Result<CashSessionSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const session = await this.deps.cashSessions.findById(input.sessionId);
      if (session === null) {
        return err(CashErrors.sessionNotFound(input.sessionId));
      }

      const now = this.deps.clock.now();
      session.forceClose({ closedById: input.actor.userId, now, reason: input.reason });

      await this.deps.cashSessions.save(session);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CASH_FORCE_CLOSED,
        entityType: 'CashSession',
        entityId: session.id,
        metadata: { reason: input.reason, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toCashSessionSummary(session));
    });
  }
}
