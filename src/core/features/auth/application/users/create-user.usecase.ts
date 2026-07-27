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
import { Pin } from '../../domain/pin.vo.js';
import { User } from '../../domain/user.entity.js';
import type { AuthSession } from '../auth-session.js';
import { toUserSummary, type UserSummary } from './user-summary.js';
import type { UserAdminDependencies } from './user-admin.deps.js';

export interface CreateUserInput {
  readonly actor: AuthSession;
  readonly fullName: string;
  readonly username: string;
  readonly pin: string;
  readonly roleId: RoleId;
}

export class CreateUserUseCase implements UseCase<CreateUserInput, UserSummary> {
  constructor(private readonly deps: UserAdminDependencies) {}

  async execute(input: CreateUserInput): Promise<Result<UserSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const username = input.username.trim().toLowerCase();

      if (await this.deps.users.existsUsername(this.deps.siteId, username)) {
        return err(AuthErrors.usernameTaken(username));
      }

      const role = await this.deps.roles.findById(input.roleId);
      if (role === null) {
        return err(AuthErrors.roleNotFound(input.roleId));
      }

      // Un usuario administrador nuevo tambien nace con la exigencia de 6 digitos.
      const pin = Pin.create(input.pin, { requireStrong: role.isAdmin });
      const now = this.deps.clock.now();

      const user = User.create({
        id: asId<UserId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        fullName: input.fullName,
        username,
        pinHash: await this.deps.hasher.hash(pin),
        roleId: role.id,
      });

      await this.deps.users.save(user);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.USER_CREATED,
        entityType: 'User',
        entityId: user.id,
        metadata: { username: user.username, role: role.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toUserSummary(user, role, now));
    });
  }
}
