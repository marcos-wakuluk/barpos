import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { RoleRepository } from '../../domain/ports/role.repository.js';
import type { UserRepository } from '../../domain/ports/user.repository.js';
import type { Role } from '../../domain/role.entity.js';
import { toUserSummary, type UserSummary } from './user-summary.js';

export class ListUsersUseCase implements UseCase<void, readonly UserSummary[]> {
  constructor(
    private readonly users: UserRepository,
    private readonly roles: RoleRepository,
    private readonly clock: Clock,
    private readonly siteId: SiteId,
  ) {}

  async execute(): Promise<Result<readonly UserSummary[], AppError>> {
    const [users, roles] = await Promise.all([
      this.users.listAll(this.siteId),
      this.roles.listAll(),
    ]);

    // Se indexan los roles una vez en vez de consultar por usuario: con 20
    // usuarios da igual, pero evita el patron N+1 antes de que se instale.
    const byId = new Map<string, Role>(roles.map((role) => [role.id, role]));
    const now = this.clock.now();

    return ok(users.map((user) => toUserSummary(user, byId.get(user.roleId) ?? null, now)));
  }
}
