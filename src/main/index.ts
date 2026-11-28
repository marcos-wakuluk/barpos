import { app, BrowserWindow, dialog } from 'electron';
import { createAppContext, disposeAppContext, type AppContext } from './bootstrap/app-context.js';
import {
  createApplication,
  startBackupScheduler,
  startPrintQueueWatcher,
  type Application,
} from './bootstrap/application.js';
import { startHeartbeat } from './bootstrap/heartbeat.js';
import { registerAuthHandlers } from './ipc/handlers/auth.handlers.js';
import { registerBackupHandlers } from './ipc/handlers/backup.handlers.js';
import { registerCashSessionHandlers } from './ipc/handlers/cash-session.handlers.js';
import { registerCatalogHandlers } from './ipc/handlers/catalog.handlers.js';
import { registerCompanyHandlers } from './ipc/handlers/company.handlers.js';
import { registerOnboardingHandlers } from './ipc/handlers/onboarding.handlers.js';
import { registerPrintingHandlers } from './ipc/handlers/printing.handlers.js';
import { registerReportsHandlers } from './ipc/handlers/reports.handlers.js';
import { registerSalesHandlers } from './ipc/handlers/sales.handlers.js';
import { registerSystemHandlers } from './ipc/handlers/system.handlers.js';
import { registerUserHandlers } from './ipc/handlers/users.handlers.js';
import { IpcRouter } from './ipc/ipc-router.js';
import { accessMiddleware, loggingMiddleware } from './ipc/middlewares/index.js';
import { bootstrapClient } from './bootstrap/client-bootstrap.js';
import { peekNetworkRole } from './bootstrap/network-role.js';
import { LanServer } from './lan/lan-server.js';
import { createMainWindow } from './windows/main-window.js';

const APP_USER_MODEL_ID = 'app.barpos.pos';

let context: AppContext | null = null;
let application: Application | null = null;
let clientStop: (() => void) | null = null;
const stoppers: (() => void)[] = [];
let shuttingDown = false;

/**
 * Instancia unica.
 *
 * Lo que hay que proteger es **la base**, no la maquina: dos procesos sobre el
 * mismo SQLite es la forma mas rapida de corromper una noche de ventas. Pero el
 * lock de Electron es global por aplicacion, no por directorio de datos.
 *
 * Por eso, cuando el operador eligio explicitamente un directorio propio con
 * `BARPOS_DATA_DIR`, no esta compitiendo por la base por defecto y el lock no
 * corresponde. Es el caso de los tests E2E —cada uno con su instalacion
 * limpia— y el de quien quiera correr dos puestos de prueba en una misma PC.
 */
const usesDedicatedDataDir = (process.env.BARPOS_DATA_DIR ?? '').trim() !== '';

if (!usesDedicatedDataDir && !app.requestSingleInstanceLock()) {
  app.quit();
}

app.on('second-instance', () => {
  const [window] = BrowserWindow.getAllWindows();
  if (window !== undefined) {
    if (window.isMinimized()) {
      window.restore();
    }
    window.focus();
  }
});

const fatal = (error: unknown): void => {
  const message = error instanceof Error ? error.message : String(error);
  dialog.showErrorBox(
    'BarPOS no pudo iniciar',
    `${message}\n\nRevise los registros o contacte a soporte tecnico.`,
  );
  app.exit(1);
};

const bootstrap = async (): Promise<void> => {
  if (peekNetworkRole() === 'CLIENT') {
    clientStop = bootstrapClient();
    return;
  }

  context = await createAppContext();
  application = await createApplication(context, context.domain);

  const router = new IpcRouter(
    context.logger,
    context.ids,
    () => application?.session.get() ?? null,
  );
  router.use(loggingMiddleware).use(accessMiddleware);

  registerSystemHandlers(router, application);
  registerAuthHandlers(router, application);
  registerUserHandlers(router, application);
  registerCatalogHandlers(router, application);
  registerCashSessionHandlers(router, application);
  registerSalesHandlers(router, application);
  registerReportsHandlers(router, application);
  registerBackupHandlers(router, application);
  registerPrintingHandlers(router, application);
  registerOnboardingHandlers(router, application);
  registerCompanyHandlers(router, application);
  router.listen();

  if (context.config.get().network.role === 'SERVER') {
    const lan = new LanServer({
      router,
      login: application.auth.login,
      logger: context.logger,
      port: context.config.get().network.lanPort,
    });
    await lan.start();
    stoppers.push(() => {
      void lan.stop();
    });
  }

  stoppers.push(
    startHeartbeat(context, application.events),
    // Cierre de sesion por inactividad: desactivado a pedido (el operador
    // prefiere que la sesion quede abierta sin limite de tiempo).
    startPrintQueueWatcher(application),
    startBackupScheduler(application),
  );

  createMainWindow();
  context.logger.info('Ventana principal creada', {
    bootMs: Date.now() - context.startedAt.getTime(),
  });
};

const shutdown = async (): Promise<void> => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  if (clientStop !== null) {
    clientStop();
    clientStop = null;
    return;
  }

  if (context === null) {
    shuttingDown = false;
    return;
  }

  for (const stop of stoppers) {
    stop();
  }
  application?.session.end('logout');
  await application?.backup.automatic.whenIdle();
  await disposeAppContext(context);
  context = null;
  application = null;
};

app.whenReady().then(
  async () => {
    app.setAppUserModelId(APP_USER_MODEL_ID);
    try {
      await bootstrap();
    } catch (error) {
      context?.logger.error('Fallo el arranque', error);
      fatal(error);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  },
  (error: unknown) => {
    fatal(error);
  },
);

app.on('window-all-closed', () => {
  app.quit();
});

// El apagado ordenado se hace una sola vez y bloquea la salida hasta terminar.
app.on('before-quit', (event) => {
  if (shuttingDown || (context === null && clientStop === null)) {
    return;
  }
  event.preventDefault();
  void shutdown().finally(() => {
    app.quit();
  });
});

process.on('uncaughtException', (error) => {
  context?.logger.error('Excepcion no capturada', error);
});

process.on('unhandledRejection', (reason) => {
  context?.logger.error('Promesa rechazada sin manejar', reason);
});
