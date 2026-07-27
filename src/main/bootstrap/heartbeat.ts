import type { IpcEventPublisher } from '../ipc/ipc-events.js';
import type { AppContext } from './app-context.js';

const INTERVAL_MS = 10_000;

/**
 * Latido periodico hacia el renderer. Alimenta el indicador de estado de la
 * barra superior y, de paso, deja probado el canal de push en produccion.
 */
export const startHeartbeat = (context: AppContext, events: IpcEventPublisher): (() => void) => {
  const timer = setInterval(() => {
    events.emit('system.heartbeat', {
      at: context.clock.now().toISOString(),
      uptimeMs: Math.max(0, Date.now() - context.startedAt.getTime()),
      rssBytes: process.memoryUsage().rss,
    });
  }, INTERVAL_MS);

  timer.unref();
  return () => {
    clearInterval(timer);
  };
};
