import type { RoleId, UserId } from '../../../../shared/kernel/branded-id.js';
import type { Role } from '../../domain/role.entity.js';
import type { User } from '../../domain/user.entity.js';

/** Vista de usuario para la UI. Nunca lleva el hash del PIN. */
export interface UserSummary {
  readonly id: UserId;
  readonly fullName: string;
  readonly username: string;
  readonly roleId: RoleId;
  readonly roleName: string;
  readonly isActive: boolean;
  readonly isLocked: boolean;
  readonly lastLoginAt: Date | null;
}

export const toUserSummary = (user: User, role: Role | null, now: Date): UserSummary => ({
  id: user.id,
  fullName: user.fullName,
  username: user.username,
  roleId: user.roleId,
  roleName: role?.name ?? 'DESCONOCIDO',
  isActive: user.isActive,
  isLocked: user.isLockedAt(now),
  lastLoginAt: user.lastLoginAt,
});
