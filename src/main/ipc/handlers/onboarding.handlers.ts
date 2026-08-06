import { unwrap } from '@core/shared/kernel/result.js';
import type { Application } from '../../bootstrap/application.js';
import type { IpcRouter } from '../ipc-router.js';

export const registerOnboardingHandlers = (router: IpcRouter, app: Application): void => {
  const { onboarding } = app;

  router
    .register('onboarding.status', async () => unwrap(await onboarding.getStatus.execute()))

    .register('onboarding.complete', async (input) =>
      unwrap(await onboarding.complete.execute({ siteName: input.siteName })),
    );
};
