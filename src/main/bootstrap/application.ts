import type { AuthModule } from '../auth/auth-module.js';
import { createAuthModule } from '../auth/auth-module.js';
import { SessionManager } from '../session/session-manager.js';
import { IpcEventPublisher } from '../ipc/ipc-events.js';
import { toSessionDto } from '../auth/session.presenter.js';
import type { AppContext } from './app-context.js';
import type { DomainContainer } from './container.js';
import { provisionInstallation } from './provisioning.js';

/**
 * Aplicacion cableada: contexto, dominio, autenticacion y sesion.
 *
 * Existe porque el modulo de auth necesita el `siteId` real, que recien se
 * conoce despues del provisionamiento. Armarlo todo en el contenedor obligaria
 * a inventar un `siteId` provisorio, y un id provisorio en las claves foraneas
 * de una base de ventas es exactamente el tipo de atajo que despues no se puede
 * deshacer.
 */
export interface Application {
  readonly context: AppContext;
  readonly domain: DomainContainer;
  readonly auth: AuthModule;
  readonly session: SessionManager;
  readonly events: IpcEventPublisher;
  readonly installation: { readonly siteId: string; readonly deviceId: string };
}

export const createApplication = async (
  context: AppContext,
  domain: DomainContainer,
): Promise<Application> => {
  const report = await provisionInstallation(context, domain);
  const events = new IpcEventPublisher(context.logger);

  const session = new SessionManager(context.clock, context.logger, (reason, ended) => {
    if (reason === 'inactivity') {
      void domain.unitOfWork
        .run(() => authModule.logout.execute({ session: ended, reason: 'inactivity' }))
        .catch((error: unknown) => {
          context.logger.error('No se pudo auditar el cierre por inactividad', error);
        });
    }
    events.emit('auth.sessionChanged', { session: null, reason });
  });

  const authModule = createAuthModule(context, domain, report.siteId);

  return {
    context,
    domain,
    auth: authModule,
    session,
    events,
    installation: { siteId: report.siteId, deviceId: report.deviceId },
  };
};

/**
 * Vigilante de inactividad. Sin esto, un cajero que se va deja la caja abierta
 * con su usuario para el que pase.
 */
export const startIdleWatcher = (app: Application): (() => void) => {
  const CHECK_INTERVAL_MS = 30_000;

  const timer = setInterval(() => {
    app.session.enforceIdleTimeout(app.context.config.get().operations.sessionIdleMinutes);
  }, CHECK_INTERVAL_MS);

  timer.unref();
  return () => {
    clearInterval(timer);
  };
};

export const currentSessionDto = (app: Application): ReturnType<typeof toSessionDto> | null => {
  const session = app.session.get();
  return session === null ? null : toSessionDto(session);
};
