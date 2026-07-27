import type { AppError } from '../../../../shared/kernel/errors.js';
import type { Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../auth-session.js';

export interface Credentials {
  readonly username: string;
  readonly pin: string;
}

/**
 * Puerto de verificacion de credenciales.
 *
 * Lo comparten el login y la elevacion de permisos: la verificacion es
 * identica, lo que cambia es el efecto. Sin este puerto, la logica delicada
 * —bloqueo progresivo, rehash, auditoria— estaria duplicada en dos lugares.
 */
export interface Authenticator {
  verify(credentials: Credentials): Promise<Result<AuthSession, AppError>>;
}
