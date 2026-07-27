import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { Logger } from '@core/shared/kernel/logger.js';
import type { IpcChannel } from '@contracts/ipc/contract.js';

/**
 * Contexto de una invocacion. Los guards de licencia, autenticacion y permisos
 * del Sprint 1 se enchufan aca sin tocar los handlers.
 */
export interface IpcContext {
  readonly channel: IpcChannel;
  readonly requestId: string;
  readonly logger: Logger;
  readonly startedAt: number;
  /** Sesion vigente al momento de la invocacion. `null` si no hay. */
  readonly session: AuthSession | null;
}

export type IpcNext<T> = () => Promise<T>;

export type IpcMiddleware = <T>(context: IpcContext, next: IpcNext<T>) => Promise<T>;
