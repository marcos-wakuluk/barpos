import { unwrap } from '@core/shared/kernel/result.js';
import type { Application } from '../../bootstrap/application.js';
import type { IpcRouter } from '../ipc-router.js';

export const registerCompanyHandlers = (router: IpcRouter, app: Application): void => {
  const { companySettings } = app;

  router
    .register('company.settings.get', async () => unwrap(await companySettings.get.execute()))

    .register('company.settings.update', async (input) =>
      unwrap(await companySettings.update.execute(input)),
    );
};
