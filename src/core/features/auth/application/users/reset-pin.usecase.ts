import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type UserId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import { AuthErrors } from '../../domain/auth.errors.js';
import { Pin } from '../../domain/pin.vo.js';
import type { AuthSession } from '../auth-session.js';
import type { UserAdminDependencies } from './user-admin.deps.js';

export interface ResetPinInput {
  readonly actor: AuthSession;
  readonly userId: UserId;
  readonly newPin: string;
}

/**
 * Un administrador le asigna un PIN nuevo a otro usuario.
 *
 * No pide el PIN anterior a proposito: el caso de uso real es "el cajero se
 * olvido el suyo un sabado a la noche". Queda auditado quien lo hizo y sobre
 * quien, que es el control que corresponde aca.
 */
export class ResetPinUseCase implements UseCase<ResetPinInput, void> {
  constructor(private readonly deps: UserAdminDependencies) {}

  async execute(input: ResetPinInput): Promise<Result<void, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const user = await this.deps.users.findById(input.userId);
      if (user === null) {
        return err(AuthErrors.userNotFound(input.userId));
      }

      const role = await this.deps.roles.findById(user.roleId);
      const pin = Pin.create(input.newPin, { requireStrong: role?.isAdmin === true });
      const now = this.deps.clock.now();

      // `changePin` limpia intentos fallidos y bloqueo: es exactamente lo que
      // hace falta cuando alguien quedo trabado probando el PIN que no era.
      user.changePin(await this.deps.hasher.hash(pin), now);
      await this.deps.users.save(user);

      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.USER_PIN_CHANGED,
        entityType: 'User',
        entityId: user.id,
        metadata: { username: user.username, by: input.actor.username, self: false },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(undefined);
    });
  }
}
