import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type UserId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import { err, isErr, ok, type Result } from '../../../../shared/kernel/result.js';
import { AuthErrors } from '../../domain/auth.errors.js';
import { sessionCan } from '../auth-session.js';
import type { Authenticator } from '../ports/authenticator.js';

export interface AuthorizeInput {
  readonly username: string;
  readonly pin: string;
  readonly permission: string;
  /** Que se esta autorizando. Va al registro de auditoria. */
  readonly action: string;
}

export interface AuthorizationGrant {
  readonly authorizedById: UserId;
  readonly authorizedByName: string;
}

/**
 * Elevacion puntual de permisos: un supervisor autoriza una accion sin cambiar
 * la sesion del cajero.
 *
 * Es el mecanismo que sostiene el control anti-fraude: anular una venta exige
 * un segundo usuario, y ambos quedan registrados (doc 04, seccion 5). No abre
 * sesion ni deja nada "elevado": autoriza una accion y se termina ahi.
 */
export interface AuthorizeDependencies {
  readonly authenticator: Authenticator;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly deviceName: string;
}

export class AuthorizeUseCase implements UseCase<AuthorizeInput, AuthorizationGrant> {
  constructor(private readonly deps: AuthorizeDependencies) {}

  async execute(input: AuthorizeInput): Promise<Result<AuthorizationGrant, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const result = await this.deps.authenticator.verify(input);
      if (isErr(result)) {
        return result;
      }

      const supervisor = result.value;
      if (!sessionCan(supervisor, input.permission)) {
        return err(AuthErrors.missingPermission(input.permission));
      }

      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: supervisor.siteId,
        userId: supervisor.userId,
        action: AuditAction.USER_AUTHORIZED,
        entityType: 'User',
        entityId: supervisor.userId,
        metadata: {
          username: supervisor.username,
          permission: input.permission,
          authorizedAction: input.action,
        },
        deviceName: this.deps.deviceName,
        createdAt: this.deps.clock.now(),
      });

      return ok({ authorizedById: supervisor.userId, authorizedByName: supervisor.fullName });
    });
  }
}
