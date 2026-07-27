import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { UserRow } from '../../../shared/infrastructure/prisma/rows.js';
import type { SiteId, UserId } from '../../../shared/kernel/branded-id.js';
import type { UserRepository } from '../domain/ports/user.repository.js';
import type { User } from '../domain/user.entity.js';
import { fromUser, toUser } from './auth.mappers.js';

const ACTIVE = { deletedAt: null } as const;

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: UserId): Promise<User | null> {
    const row: UserRow | null = await this.context.client.user.findUnique({ where: { id } });
    return row === null ? null : toUser(row);
  }

  async findByUsername(siteId: SiteId, username: string): Promise<User | null> {
    const row: UserRow | null = await this.context.client.user.findUnique({
      where: { siteId_username: { siteId, username: username.trim().toLowerCase() } },
    });
    return row?.deletedAt === null ? toUser(row) : null;
  }

  async listActive(siteId: SiteId): Promise<readonly User[]> {
    const rows: UserRow[] = await this.context.client.user.findMany({
      where: { siteId, isActive: true, ...ACTIVE },
      orderBy: { fullName: 'asc' },
    });
    return rows.map(toUser);
  }

  async listAll(siteId: SiteId): Promise<readonly User[]> {
    const rows: UserRow[] = await this.context.client.user.findMany({
      where: { siteId, ...ACTIVE },
      orderBy: { fullName: 'asc' },
    });
    return rows.map(toUser);
  }

  /**
   * Cuenta administradores activos. Lo usa la regla que impide dejar el sistema
   * sin ningun administrador: sin ella, un cliente se queda afuera de su propio
   * producto y hace falta soporte para entrar.
   */
  async countActiveAdmins(siteId: SiteId): Promise<number> {
    return this.context.client.user.count({
      where: { siteId, isActive: true, ...ACTIVE, role: { name: 'ADMIN' } },
    });
  }

  async existsUsername(siteId: SiteId, username: string): Promise<boolean> {
    const found = await this.context.client.user.count({
      where: { siteId, username: username.trim().toLowerCase() },
    });
    return found > 0;
  }

  async save(user: User): Promise<void> {
    const data = fromUser(user);
    await this.context.client.user.upsert({
      where: { id: data.id },
      create: data,
      update: {
        fullName: data.fullName,
        pinHash: data.pinHash,
        roleId: data.roleId,
        isActive: data.isActive,
        failedLogins: data.failedLogins,
        lockedUntil: data.lockedUntil,
        lastLoginAt: data.lastLoginAt,
      },
    });
  }
}
