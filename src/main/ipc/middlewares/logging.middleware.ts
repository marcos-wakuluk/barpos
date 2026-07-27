import type { IpcContext, IpcNext } from '../ipc-context.js';

/** Presupuesto de latencia por invocacion. Superarlo deja rastro en el log. */
const SLOW_CALL_MS = 50;

export const loggingMiddleware = async <T>(context: IpcContext, next: IpcNext<T>): Promise<T> => {
  context.logger.debug('IPC ->', { channel: context.channel });

  try {
    const result = await next();
    const durationMs = Date.now() - context.startedAt;

    if (durationMs > SLOW_CALL_MS) {
      context.logger.warn('IPC lento', { channel: context.channel, durationMs });
    } else {
      context.logger.debug('IPC <-', { channel: context.channel, durationMs });
    }
    return result;
  } catch (error) {
    context.logger.error('IPC fallo', error, {
      channel: context.channel,
      durationMs: Date.now() - context.startedAt,
    });
    throw error;
  }
};
