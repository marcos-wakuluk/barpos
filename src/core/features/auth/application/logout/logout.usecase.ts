import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import { asId, type AuditLogId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../auth-session.js';

export interface LogoutInput {
  readonly session: AuthSession;
  readonly reason: 'manual' | 'inactivity' | 'shutdown';
}

/**
 * Cierre de sesion.
 *
 * El estado de sesion lo maneja el proceso principal; lo que aporta este caso
 * de uso es el rastro: quien salio, cuando y por que. En un turno compartido,
 * saber a que hora dejo de operar cada cajero es parte del control.
 */
export class LogoutUseCase implements UseCase<LogoutInput, void> {
  constructor(
    private readonly audit: AuditRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly deviceName: string,
  ) {}

  async execute(input: LogoutInput): Promise<Result<void, AppError>> {
    const { session } = input;

    await this.audit.append({
      id: asId<AuditLogId>(this.ids.next()),
      siteId: session.siteId,
      userId: session.userId,
      action: AuditAction.USER_LOGOUT,
      entityType: 'User',
      entityId: session.userId,
      metadata: {
        username: session.username,
        reason: input.reason,
        sessionMinutes: Math.round(
          (this.clock.now().getTime() - session.loginAt.getTime()) / 60_000,
        ),
      },
      deviceName: this.deviceName,
      createdAt: this.clock.now(),
    });

    return ok(undefined);
  }
}
