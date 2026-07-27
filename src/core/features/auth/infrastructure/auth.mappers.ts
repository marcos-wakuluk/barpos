import type { RoleRow, UserRow } from '../../../shared/infrastructure/prisma/rows.js';
import { asId, type RoleId, type SiteId, type UserId } from '../../../shared/kernel/branded-id.js';
import { Role } from '../domain/role.entity.js';
import { User } from '../domain/user.entity.js';

/** Los permisos viajan como JSON en una columna TEXT: SQLite no tiene arrays. */
const parsePermissions = (raw: string): readonly string[] => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === 'string') : [];
  } catch {
    // Un rol con permisos corruptos se degrada a "sin permisos", nunca a "todos".
    return [];
  }
};

export const toRole = (row: RoleRow): Role =>
  Role.fromSnapshot({
    id: asId<RoleId>(row.id),
    name: row.name,
    isSystem: row.isSystem,
    permissions: parsePermissions(row.permissions),
  });

export const fromRole = (role: Role): RoleRow => {
  const s = role.toSnapshot();
  return {
    id: s.id,
    name: s.name,
    isSystem: s.isSystem,
    permissions: JSON.stringify(s.permissions),
  };
};

export const toUser = (row: UserRow): User =>
  User.fromSnapshot({
    id: asId<UserId>(row.id),
    siteId: asId<SiteId>(row.siteId),
    fullName: row.fullName,
    username: row.username,
    pinHash: row.pinHash,
    roleId: asId<RoleId>(row.roleId),
    isActive: row.isActive,
    failedLogins: row.failedLogins,
    lockedUntil: row.lockedUntil,
    lastLoginAt: row.lastLoginAt,
  });

export const fromUser = (user: User): Omit<UserRow, 'deletedAt'> => {
  const s = user.toSnapshot();
  return {
    id: s.id,
    siteId: s.siteId,
    fullName: s.fullName,
    username: s.username,
    pinHash: s.pinHash,
    roleId: s.roleId,
    isActive: s.isActive,
    failedLogins: s.failedLogins,
    lockedUntil: s.lockedUntil,
    lastLoginAt: s.lastLoginAt,
  };
};
