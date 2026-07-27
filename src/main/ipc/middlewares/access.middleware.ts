import { ipcContract } from '@contracts/ipc/contract.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import { sessionCan } from '@core/features/auth/application/auth-session.js';
import type { IpcContext, IpcNext } from '../ipc-context.js';

/**
 * Guarda de acceso.
 *
 * Lee el nivel declarado en el contrato y lo hace cumplir. Vive en el main: un
 * renderer comprometido no puede saltearla porque la verificacion no esta de su
 * lado. Los handlers, por lo tanto, pueden asumir que quien llega tiene permiso.
 */
export const accessMiddleware = async <T>(context: IpcContext, next: IpcNext<T>): Promise<T> => {
  const { access } = ipcContract[context.channel];

  if (access.kind === 'public') {
    return next();
  }

  const { session } = context;
  if (session === null) {
    throw AuthErrors.sessionRequired();
  }

  if (access.kind === 'permission' && !sessionCan(session, access.permission)) {
    context.logger.warn('Acceso denegado por permiso', {
      channel: context.channel,
      username: session.username,
      required: access.permission,
    });
    throw AuthErrors.missingPermission(access.permission);
  }

  return next();
};
