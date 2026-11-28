import { asId, type DeviceId } from '@core/shared/kernel/branded-id.js';
import type { AuthModule } from '../auth/auth-module.js';
import { createAuthModule } from '../auth/auth-module.js';
import type { CatalogModule } from '../catalog/catalog-module.js';
import { createCatalogModule } from '../catalog/catalog-module.js';
import type { CashSessionModule } from '../cash-session/cash-session-module.js';
import { createCashSessionModule } from '../cash-session/cash-session-module.js';
import type { SalesModule } from '../sales/sales-module.js';
import { createSalesModule } from '../sales/sales-module.js';
import type { ReportsModule } from '../reports/reports-module.js';
import { createReportsModule } from '../reports/reports-module.js';
import type { BackupModule } from '../backup/backup-module.js';
import { createBackupModule } from '../backup/backup-module.js';
import type { PrintingModule } from '../printing/printing-module.js';
import { createPrintingModule } from '../printing/printing-module.js';
import type { OnboardingModule } from '../onboarding/onboarding-module.js';
import { createOnboardingModule } from '../onboarding/onboarding-module.js';
import type { CompanySettingsModule } from '../onboarding/company-settings-module.js';
import { createCompanySettingsModule } from '../onboarding/company-settings-module.js';
import { UpdaterService } from '../updater/updater-service.js';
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
  readonly catalog: CatalogModule;
  readonly cashSession: CashSessionModule;
  readonly sales: SalesModule;
  readonly reports: ReportsModule;
  readonly backup: BackupModule;
  readonly printing: PrintingModule;
  readonly onboarding: OnboardingModule;
  readonly companySettings: CompanySettingsModule;
  readonly updater: UpdaterService;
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
  const catalogModule = createCatalogModule(context, domain, authModule.siteId);
  const deviceId = asId<DeviceId>(report.deviceId);
  const cashSessionModule = createCashSessionModule(context, domain, authModule.siteId, deviceId);
  const salesModule = createSalesModule(context, domain, authModule.siteId, deviceId);
  const reportsModule = createReportsModule(domain, authModule.siteId);
  const backupModule = createBackupModule(context, domain);
  const printingModule = createPrintingModule(context, authModule.siteId);
  const onboardingModule = createOnboardingModule(context, domain, authModule.siteId);
  const companySettingsModule = createCompanySettingsModule(context, domain, authModule.siteId);
  const updater = new UpdaterService(context.logger);

  return {
    context,
    domain,
    auth: authModule,
    catalog: catalogModule,
    cashSession: cashSessionModule,
    sales: salesModule,
    reports: reportsModule,
    backup: backupModule,
    printing: printingModule,
    onboarding: onboardingModule,
    companySettings: companySettingsModule,
    updater,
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

/**
 * Reintenta trabajos de impresion pendientes. Corre en el main, no en el
 * momento de la venta: la venta no puede esperar a que la impresora conteste.
 */
export const startPrintQueueWatcher = (app: Application): (() => void) => {
  const CHECK_INTERVAL_MS = 5000;

  const timer = setInterval(() => {
    app.printing.processQueue.execute().catch((error: unknown) => {
      app.context.logger.error('Fallo procesando la cola de impresion', error);
    });
  }, CHECK_INTERVAL_MS);

  timer.unref();
  return () => {
    clearInterval(timer);
  };
};

/**
 * Backup diario. Se revisa seguido en vez de programar una hora exacta: si la
 * PC estaba apagada, la copia pendiente se hace al poco de prenderla.
 */
export const startBackupScheduler = (app: Application): (() => void) => {
  const FIRST_CHECK_MS = 60_000;
  const CHECK_INTERVAL_MS = 10 * 60_000;

  const check = (): void => {
    void app.backup.automatic.runDailyIfDue();
  };
  const first = setTimeout(check, FIRST_CHECK_MS);
  const timer = setInterval(check, CHECK_INTERVAL_MS);

  first.unref();
  timer.unref();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
};

export const currentSessionDto = (app: Application): ReturnType<typeof toSessionDto> | null => {
  const session = app.session.get();
  return session === null ? null : toSessionDto(session);
};
