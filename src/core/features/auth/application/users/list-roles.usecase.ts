import type { UseCase } from '../../../../shared/application/use-case.js';
import type { RoleId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { RoleRepository } from '../../domain/ports/role.repository.js';

export interface RoleSummary {
  readonly id: RoleId;
  readonly name: string;
  readonly isSystem: boolean;
  readonly permissionCount: number;
  readonly isAdmin: boolean;
}

export class ListRolesUseCase implements UseCase<void, readonly RoleSummary[]> {
  constructor(private readonly roles: RoleRepository) {}

  async execute(): Promise<Result<readonly RoleSummary[], AppError>> {
    const roles = await this.roles.listAll();

    return ok(
      roles.map((role) => ({
        id: role.id,
        name: role.name,
        isSystem: role.isSystem,
        permissionCount: role.toSnapshot().permissions.length,
        isAdmin: role.isAdmin,
      })),
    );
  }
}
