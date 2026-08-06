import { shell } from 'electron';
import type { Application } from '../../bootstrap/application.js';
import { SelfTestService } from '../../services/self-test.service.js';
import { SystemDiagnosticsService } from '../../services/system-diagnostics.service.js';
import type { IpcRouter } from '../ipc-router.js';

export const registerSystemHandlers = (router: IpcRouter, app: Application): void => {
  const diagnostics = new SystemDiagnosticsService(app.context);
  const selfTest = new SelfTestService(app.context);

  router
    .register('system.diagnostics', () => diagnostics.collect())
    .register('system.selfTest', () => selfTest.run())
    .register('system.config.get', () => app.context.config.get())
    .register('system.config.update', (patch) => app.context.config.update(patch))
    .register('system.updater.status', () => app.updater.getStatus())
    .register('system.updater.check', () => app.updater.check())
    .register('system.updater.install', () => {
      app.updater.quitAndInstall();
    })
    .register('system.openLogsFolder', async () => {
      const error = await shell.openPath(app.context.paths.logsDir);
      return { opened: error === '' };
    });
};
