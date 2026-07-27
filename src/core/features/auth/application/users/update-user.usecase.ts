import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import {
  asId,
  type AuditLogId,
  type RoleId,
  type UserId,
} from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import { AuthErrors } from '../../domain/auth.errors.js';
import type { Role } from '../../domain/role.entity.js';
import type { User } from '../../domain/user.entity.js';
import type { AuthSession } from '../auth-session.js';
import { toUserSummary, type UserSummary } from './user-summary.js';
import type { UserAdminDependencies } from './user-admin.deps.js';

export interface UpdateUserInput {
  readonly actor: AuthSession;
  readonly userId: UserId;
  readonly fullName?: string;
  readonly roleId?: RoleId;
  readonly isActive?: boolean;
  /** Desbloqueo manual tras intentos fallidos. */
  readonly unlock?: boolean;
}

export class UpdateUserUseCase implements UseCase<UpdateUserInput, UserSummary> {
  constructor(private readonly deps: UserAdminDependencies) {}

  async execute(input: UpdateUserInput): Promise<Result<UserSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const user = await this.deps.users.findById(input.userId);
      if (user === null) {
        return err(AuthErrors.userNotFound(input.userId));
      }

      const role = await this.resolveRole(user, input.roleId);
      if (role === null) {
        return err(AuthErrors.roleNotFound(input.roleId ?? user.roleId));
      }

      const protection = await this.assertNotLastAdmin(user, input, role);
      if (protection !== null) {
        return err(protection);
      }

      this.apply(user, input, role.id);
      await this.deps.users.save(user);

      const now = this.deps.clock.now();
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: input.isActive === false ? AuditAction.USER_DEACTIVATED : AuditAction.USER_UPDATED,
        entityType: 'User',
        entityId: user.id,
        metadata: { username: user.username, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toUserSummary(user, role, now));
    });
  }

  private async resolveRole(user: User, roleId?: RoleId): Promise<Role | null> {
    return this.deps.roles.findById(roleId ?? user.roleId);
  }

  /**
   * Nadie puede dejar la instalacion sin administradores activos: si eso pasa,
   * el cliente se queda afuera de su propio sistema y hace falta soporte para
   * volver a entrar.
   */
  private async assertNotLastAdmin(
    user: User,
    input: UpdateUserInput,
    nextRole: Role,
  ): Promise<AppError | null> {
    const currentRole = await this.deps.roles.findById(user.roleId);
    const wasAdmin = currentRole?.isAdmin === true;
    const losesAdmin = wasAdmin && (input.isActive === false || !nextRole.isAdmin);

    if (!losesAdmin) {
      return null;
    }
    const activeAdmins = await this.deps.users.countActiveAdmins(this.deps.siteId);
    return activeAdmins <= 1 ? AuthErrors.lastAdminProtected() : null;
  }

  private apply(user: User, input: UpdateUserInput, roleId: RoleId): void {
    if (input.fullName !== undefined) {
      user.rename(input.fullName);
    }
    if (input.roleId !== undefined) {
      user.assignRole(roleId);
    }
    if (input.unlock === true) {
      user.unlock();
    }
    if (input.isActive === true) {
      user.activate();
    } else if (input.isActive === false) {
      user.deactivate();
    }
  }
}
