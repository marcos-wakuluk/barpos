import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { RoleRow } from '../../../shared/infrastructure/prisma/rows.js';
import type { RoleId } from '../../../shared/kernel/branded-id.js';
import type { RoleRepository } from '../domain/ports/role.repository.js';
import type { Role } from '../domain/role.entity.js';
import { fromRole, toRole } from './auth.mappers.js';

export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: RoleId): Promise<Role | null> {
    const row: RoleRow | null = await this.context.client.role.findUnique({ where: { id } });
    return row === null ? null : toRole(row);
  }

  async findByName(name: string): Promise<Role | null> {
    const row: RoleRow | null = await this.context.client.role.findUnique({
      where: { name: name.trim().toUpperCase() },
    });
    return row === null ? null : toRole(row);
  }

  async listAll(): Promise<readonly Role[]> {
    const rows: RoleRow[] = await this.context.client.role.findMany({ orderBy: { name: 'asc' } });
    return rows.map(toRole);
  }

  async save(role: Role): Promise<void> {
    const data = fromRole(role);
    await this.context.client.role.upsert({
      where: { id: data.id },
      create: data,
      update: { name: data.name, permissions: data.permissions },
    });
  }
}
