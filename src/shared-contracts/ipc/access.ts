import type { PermissionName } from '../dto/auth.dto.js';

/**
 * Nivel de acceso de un canal IPC.
 *
 * Es obligatorio en cada procedimiento: TypeScript no deja agregar un canal sin
 * declararlo. Si la seguridad fuera opcional, el canal que alguien olvide
 * anotar seria justo el que quede abierto.
 */
export type IpcAccess =
  /** Alcanzable sin sesion. Reservado para login y lo que la UI necesita antes. */
  | { readonly kind: 'public' }
  /** Requiere sesion iniciada, sin permiso especifico. */
  | { readonly kind: 'authenticated' }
  /** Requiere sesion con este permiso. El rol ADMIN los tiene todos. */
  | { readonly kind: 'permission'; readonly permission: PermissionName };

export const PUBLIC: IpcAccess = { kind: 'public' };
export const AUTHENTICATED: IpcAccess = { kind: 'authenticated' };
export const requires = (permission: PermissionName): IpcAccess => ({
  kind: 'permission',
  permission,
});
