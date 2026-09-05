import { app } from 'electron';
import { ipcContract, type IpcChannel } from '@contracts/ipc/contract.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import {
  createAppPaths,
  ensureAppDirectories,
} from '@core/shared/infrastructure/config/app-paths.js';
import { ConfigStore } from '@core/shared/infrastructure/config/config-store.js';
import { FileLogger } from '@core/shared/infrastructure/logging/file-logger.js';
import { SystemClock } from '@core/shared/kernel/clock.js';
import { UuidV7Generator } from '@core/shared/kernel/id.js';
import type { Logger } from '@core/shared/kernel/logger.js';
import { fromSessionDto, toSessionDto } from '../auth/session.presenter.js';
import { resolveBaseDir } from './network-role.js';
import { IpcEventPublisher } from '../ipc/ipc-events.js';
import { IpcRouter } from '../ipc/ipc-router.js';
import { LanClient } from '../lan/lan-client.js';
import { relayedAppError } from '../lan/relayed-error.js';
import { SessionManager } from '../session/session-manager.js';
import { createMainWindow } from '../windows/main-window.js';

/**
 * Canales que la CLIENT resuelve por su cuenta, sin pasar por la red.
 *
 * `auth.*` es especial porque la sesion vive en el `SessionManager` de esta
 * misma maquina, no en el token crudo (ver `LanClient`/`LanServer`).
 * `system.config.*` tiene que quedar local: es literalmente donde se guarda
 * si esta maquina es SERVER, CLIENT o STANDALONE, y a que servidor apunta —
 * si eso viajara a otra maquina, no habria forma de corregirlo desde aca.
 */
const LOCAL_CHANNELS: readonly IpcChannel[] = [
  'auth.login',
  'auth.logout',
  'auth.session',
  'system.config.get',
  'system.config.update',
];

/** Token de sesion vigente contra el SERVER. Mutable a proposito: es el unico estado que la CLIENT guarda. */
class TokenHolder {
  private value: string | null = null;

  get(): string | null {
    return this.value;
  }

  set(token: string | null): void {
    this.value = token;
  }
}

/**
 * Arranque en modo CLIENT del multipuesto en LAN (docs/01-arquitectura,
 * seccion 7): esta maquina no tiene base de datos propia. Todo lo que no
 * este en `LOCAL_CHANNELS` viaja por HTTP al SERVER — el renderer no se
 * entera, porque sigue hablando con el mismo router IPC de siempre.
 *
 * Es deliberadamente mas chico que `createApplication`: sin Prisma, sin
 * provisioning, sin backups ni cola de impresion propia. Esta maquina es
 * una terminal, y lo unico que necesita para vivir es saber a quien
 * preguntarle.
 */
export const bootstrapClient = (): (() => void) => {
  const baseDir = resolveBaseDir();
  const paths = createAppPaths(baseDir);
  ensureAppDirectories(paths);

  const bootConfig = new ConfigStore(paths.configFile).get();
  const logger: Logger = new FileLogger({
    dir: paths.logsDir,
    level: bootConfig.logging.level,
    maxFileSizeMb: bootConfig.logging.maxFileSizeMb,
    retentionDays: bootConfig.logging.retentionDays,
    console: bootConfig.logging.console || !app.isPackaged,
  });
  const config = new ConfigStore(paths.configFile, logger);
  const ids = new UuidV7Generator();
  const clock = new SystemClock();
  const events = new IpcEventPublisher(logger);

  const network = config.get().network;
  const lanClient = new LanClient({ host: network.serverHost, port: network.serverPort });
  const token = new TokenHolder();

  const session = new SessionManager(clock, logger, (reason) => {
    const current = token.get();
    if (current !== null) {
      void lanClient.logout(current);
      token.set(null);
    }
    events.emit('auth.sessionChanged', { session: null, reason });
  });

  const router = new IpcRouter(logger, ids, () => session.get());
  registerLocalHandlers({ router, config, session, lanClient, events, token });
  registerForwardedHandlers(router, lanClient, token);
  router.listen();

  createMainWindow();
  logger.info('BarPOS arranco en modo CLIENT', {
    server: `${network.serverHost}:${network.serverPort}`,
  });

  return () => {
    router.dispose();
  };
};

interface LocalHandlerDeps {
  readonly router: IpcRouter;
  readonly config: ConfigStore;
  readonly session: SessionManager;
  readonly lanClient: LanClient;
  readonly events: IpcEventPublisher;
  readonly token: TokenHolder;
}

const registerLocalHandlers = ({
  router,
  config,
  session,
  lanClient,
  events,
  token,
}: LocalHandlerDeps): void => {
  router
    .register('system.config.get', () => config.get())
    .register('system.config.update', (patch) => config.update(patch))
    .register('auth.session', () => {
      const current = session.get();
      return current === null ? null : toSessionDto(current);
    })
    .register('auth.login', async (input) => {
      const result = await lanClient.login(input.username, input.pin);
      if (!result.ok) {
        throw relayedAppError(result.error);
      }
      token.set(result.data.token);
      session.start(fromSessionDto(result.data.session));
      events.emit('auth.sessionChanged', { session: result.data.session, reason: 'login' });
      return result.data.session;
    })
    .register('auth.logout', () => {
      session.end('logout');
    });
};

/**
 * Registra un reenviador generico para todo lo que no sea local. El truco es
 * el mismo `IpcRouter` de siempre: valida entrada y salida con el mismo
 * contrato Zod que usa el SERVER, asi que una respuesta malformada en el
 * medio no cuela nada raro.
 */
const registerForwardedHandlers = (
  router: IpcRouter,
  lanClient: LanClient,
  token: TokenHolder,
): void => {
  const channels = Object.keys(ipcContract) as IpcChannel[];
  for (const channel of channels) {
    if (LOCAL_CHANNELS.includes(channel)) {
      continue;
    }
    router.registerAny(channel, async (input) => {
      const current = token.get();
      if (current === null) {
        throw AuthErrors.sessionRequired();
      }
      const envelope = await lanClient.invoke(channel, input, current);
      if (!envelope.ok) {
        throw relayedAppError(envelope.error);
      }
      return envelope.data;
    });
  }
};
