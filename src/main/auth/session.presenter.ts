import { asId } from '@core/shared/kernel/branded-id.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { UserSummary } from '@core/features/auth/application/users/user-summary.js';
import type { RoleSummary } from '@core/features/auth/application/users/list-roles.usecase.js';
import type { AuthSessionDto, RoleSummaryDto, UserSummaryDto } from '@contracts/dto/auth.dto.js';

/**
 * Traduccion al formato del cable.
 *
 * Las fechas viajan como ISO 8601: la serializacion estructurada de Electron
 * transporta `Date`, pero Zod del otro lado recibiria un objeto y no un string,
 * y el contrato quedaria ambiguo. Una sola forma en el cable, siempre.
 */
export const toSessionDto = (session: AuthSession): AuthSessionDto => ({
  userId: session.userId,
  siteId: session.siteId,
  username: session.username,
  fullName: session.fullName,
  roleId: session.roleId,
  roleName: session.roleName,
  permissions: [...session.permissions],
  isAdmin: session.isAdmin,
  loginAt: session.loginAt.toISOString(),
  mustChangePin: session.mustChangePin,
});

/**
 * Inverso de `toSessionDto`. Lo usa el CLIENT del multipuesto en LAN: el
 * `AuthSession` real solo existe en el SERVER (ahi es donde corre el login),
 * asi que la CLIENT recompone uno equivalente a partir del DTO que le llega
 * por HTTP, para poder guardarlo en su `SessionManager` local igual que si
 * hubiera logueado contra su propia base.
 */
export const fromSessionDto = (dto: AuthSessionDto): AuthSession => ({
  userId: asId(dto.userId),
  siteId: asId(dto.siteId),
  username: dto.username,
  fullName: dto.fullName,
  roleId: asId(dto.roleId),
  roleName: dto.roleName,
  permissions: dto.permissions,
  isAdmin: dto.isAdmin,
  loginAt: new Date(dto.loginAt),
  mustChangePin: dto.mustChangePin,
});

export const toUserDto = (user: UserSummary): UserSummaryDto => ({
  id: user.id,
  fullName: user.fullName,
  username: user.username,
  roleId: user.roleId,
  roleName: user.roleName,
  isActive: user.isActive,
  isLocked: user.isLocked,
  lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
});

export const toRoleDto = (role: RoleSummary): RoleSummaryDto => ({
  id: role.id,
  name: role.name,
  isSystem: role.isSystem,
  permissionCount: role.permissionCount,
  isAdmin: role.isAdmin,
});
