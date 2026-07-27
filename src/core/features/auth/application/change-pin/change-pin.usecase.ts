import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type UserId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import { AuthErrors } from '../../domain/auth.errors.js';
import { Pin } from '../../domain/pin.vo.js';
import type { PinHasher } from '../../domain/ports/pin-hasher.js';
import type { RoleRepository } from '../../domain/ports/role.repository.js';
import type { UserRepository } from '../../domain/ports/user.repository.js';
import { SettingKey, type SettingsRepository } from '../ports/settings.repository.js';

export interface ChangePinInput {
  readonly userId: UserId;
  readonly currentPin: string;
  readonly newPin: string;
}

export interface ChangePinDependencies {
  readonly users: UserRepository;
  readonly roles: RoleRepository;
  readonly hasher: PinHasher;
  readonly settings: SettingsRepository;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly deviceName: string;
}

/**
 * Cambio del PIN propio.
 *
 * Exige el PIN actual aunque el usuario ya este autenticado: sin eso, dejar la
 * pantalla desbloqueada un minuto alcanzaria para que otro se quede con la
 * cuenta. Es la misma razon por la que cualquier sistema pide la contrasena
 * actual para cambiarla.
 */
export class ChangePinUseCase implements UseCase<ChangePinInput, void> {
  constructor(private readonly deps: ChangePinDependencies) {}

  async execute(input: ChangePinInput): Promise<Result<void, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const user = await this.deps.users.findById(input.userId);
      if (user === null) {
        return err(AuthErrors.userNotFound(input.userId));
      }

      const current = Pin.parseForVerification(input.currentPin);
      if (current === null || !(await this.deps.hasher.verify(current, user.pinHash))) {
        return err(AuthErrors.invalidCredentials());
      }

      const role = await this.deps.roles.findById(user.roleId);
      // El administrador exige PIN de 6 digitos: su cuenta puede todo.
      const newPin = Pin.create(input.newPin, { requireStrong: role?.isAdmin === true });

      if (await this.deps.hasher.verify(newPin, user.pinHash)) {
        return err(AuthErrors.invalidPin('El PIN nuevo tiene que ser distinto del actual'));
      }

      const now = this.deps.clock.now();
      user.changePin(await this.deps.hasher.hash(newPin), now);
      await this.deps.users.save(user);

      if (role?.isAdmin === true) {
        await this.deps.settings.set(SettingKey.ADMIN_PIN_ROTATED, 'true');
      }

      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: user.siteId,
        userId: user.id,
        action: AuditAction.USER_PIN_CHANGED,
        entityType: 'User',
        entityId: user.id,
        metadata: { username: user.username, self: true },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(undefined);
    });
  }
}
