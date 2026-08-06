import { describe, expect, it } from 'vitest';
import { asId, type SiteId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import {
  InMemorySettingsRepository,
  InMemorySiteRepository,
} from '../../testing/onboarding.doubles.js';
import { CompleteOnboardingUseCase } from './complete-onboarding.usecase.js';
import { GetOnboardingStatusUseCase } from './get-onboarding-status.usecase.js';

const SITE = asId<SiteId>('site-1');

describe('GetOnboardingStatusUseCase', () => {
  it('no esta completo por defecto, con el nombre actual del sitio', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const get = new GetOnboardingStatusUseCase({ settings, sites, siteId: SITE });

    const status = unwrap(await get.execute());
    expect(status.completed).toBe(false);
    expect(status.siteName).toBe('Mi Boliche');
  });

  it('queda completo una vez que se guardo el ajuste', async () => {
    const settings = new InMemorySettingsRepository();
    await settings.set('onboarding.completed', 'true');
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const get = new GetOnboardingStatusUseCase({ settings, sites, siteId: SITE });

    const status = unwrap(await get.execute());
    expect(status.completed).toBe(true);
  });
});

describe('CompleteOnboardingUseCase', () => {
  it('renombra el local y marca el asistente como completo', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const complete = new CompleteOnboardingUseCase({ settings, sites, siteId: SITE });

    const status = unwrap(await complete.execute({ siteName: 'Bar El Aguante' }));

    expect(status.completed).toBe(true);
    expect(status.siteName).toBe('Bar El Aguante');
    expect(await sites.getName(SITE)).toBe('Bar El Aguante');
    expect(await settings.get('onboarding.completed')).toBe('true');
  });

  it('rechaza un nombre vacio', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const complete = new CompleteOnboardingUseCase({ settings, sites, siteId: SITE });

    const result = await complete.execute({ siteName: '   ' });
    expect(isErr(result) && result.error.code).toBe('ONBOARDING_SITE_NAME_REQUIRED');
  });
});
