import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/kernel/errors.js';

/**
 * Errores de autenticacion con codigo estable.
 *
 * `invalidCredentials` es deliberadamente ambiguo: no distingue entre usuario
 * inexistente y PIN incorrecto. Decirlo confirmaria que ese usuario existe.
 */
export const AuthErrors = {
  invalidCredentials: (): UnauthorizedError =>
    new UnauthorizedError('AUTH_INVALID_CREDENTIALS', 'Usuario o PIN incorrecto'),

  accountLocked: (until: Date): UnauthorizedError =>
    new UnauthorizedError('AUTH_ACCOUNT_LOCKED', 'Cuenta bloqueada por intentos fallidos', {
      until: until.toISOString(),
    }),

  sessionRequired: (): UnauthorizedError =>
    new UnauthorizedError('AUTH_SESSION_REQUIRED', 'Necesitas iniciar sesion'),

  accountInactive: (): UnauthorizedError =>
    new UnauthorizedError('AUTH_ACCOUNT_INACTIVE', 'La cuenta esta desactivada'),

  missingPermission: (permission: string): ForbiddenError =>
    new ForbiddenError('AUTH_MISSING_PERMISSION', 'No tenes permiso para esta accion', {
      permission,
    }),

  userNotFound: (id: string): NotFoundError =>
    new NotFoundError('AUTH_USER_NOT_FOUND', 'Usuario inexistente', { id }),

  roleNotFound: (id: string): NotFoundError =>
    new NotFoundError('AUTH_ROLE_NOT_FOUND', 'Rol inexistente', { id }),

  usernameTaken: (username: string): ConflictError =>
    new ConflictError('AUTH_USERNAME_TAKEN', 'Ya existe un usuario con ese nombre', { username }),

  systemRoleImmutable: (name: string): BusinessRuleError =>
    new BusinessRuleError('AUTH_SYSTEM_ROLE_IMMUTABLE', 'Los roles de sistema no se modifican', {
      name,
    }),

  lastAdminProtected: (): BusinessRuleError =>
    new BusinessRuleError(
      'AUTH_LAST_ADMIN',
      'No se puede desactivar al ultimo administrador activo',
    ),

  invalidPin: (reason: string): BusinessRuleError =>
    new BusinessRuleError('AUTH_INVALID_PIN', reason),

  invalidUsername: (reason: string): BusinessRuleError =>
    new BusinessRuleError('AUTH_INVALID_USERNAME', reason),
};
