import type { RoleId, SiteId, UserId } from '../../../shared/kernel/branded-id.js';

/**
 * Sesion autenticada. Es un valor, no un objeto vivo: se calcula al iniciar
 * sesion y no cambia hasta el proximo login.
 *
 * Lleva los permisos ya resueltos y no el `roleId`, para que verificar un
 * permiso no requiera consultar la base en cada llamada IPC. Si un
 * administrador cambia el rol de alguien mientras esta trabajando, el cambio
 * aplica en su proximo login: en medio de una noche, cambiarle los permisos a
 * un cajero de golpe es peor que esperar.
 */
export interface AuthSession {
  readonly userId: UserId;
  readonly siteId: SiteId;
  readonly username: string;
  readonly fullName: string;
  readonly roleId: RoleId;
  readonly roleName: string;
  readonly permissions: readonly string[];
  readonly isAdmin: boolean;
  readonly loginAt: Date;
  /** True mientras el PIN siga siendo el generado en la instalacion. */
  readonly mustChangePin: boolean;
}

export const sessionCan = (session: AuthSession, permission: string): boolean =>
  session.isAdmin || session.permissions.includes(permission);
