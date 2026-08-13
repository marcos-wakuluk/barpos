import { describe, expect, it } from 'vitest';
import { asId, type SiteId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import {
  InMemorySettingsRepository,
  InMemorySiteRepository,
} from '../../testing/onboarding.doubles.js';
import { GetCompanySettingsUseCase } from './get-company-settings.usecase.js';
import { UpdateCompanySettingsUseCase } from './update-company-settings.usecase.js';

const SITE = asId<SiteId>('site-1');

describe('GetCompanySettingsUseCase', () => {
  it('devuelve vacio cuando todavia no se cargo nada', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const get = new GetCompanySettingsUseCase({ settings, sites, siteId: SITE });

    const result = unwrap(await get.execute());
    expect(result).toEqual({ name: 'Mi Boliche', address: '', phone: '', taxId: '' });
  });

  it('lee lo que se guardo con UpdateCompanySettingsUseCase', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const update = new UpdateCompanySettingsUseCase({ settings, sites, siteId: SITE });
    await update.execute({
      name: 'Bar El Aguante',
      address: 'Corrientes 1234',
      phone: '11-5555-5555',
      taxId: '20-12345678-9',
    });

    const get = new GetCompanySettingsUseCase({ settings, sites, siteId: SITE });
    const result = unwrap(await get.execute());
    expect(result).toEqual({
      name: 'Bar El Aguante',
      address: 'Corrientes 1234',
      phone: '11-5555-5555',
      taxId: '20-12345678-9',
    });
  });
});

describe('UpdateCompanySettingsUseCase', () => {
  it('rechaza un nombre vacio', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const update = new UpdateCompanySettingsUseCase({ settings, sites, siteId: SITE });

    const result = await update.execute({ name: '   ', address: '', phone: '', taxId: '' });
    expect(isErr(result) && result.error.code).toBe('COMPANY_NAME_REQUIRED');
  });

  it('recorta espacios en todos los campos', async () => {
    const settings = new InMemorySettingsRepository();
    const sites = new InMemorySiteRepository().seed(SITE, 'Mi Boliche');
    const update = new UpdateCompanySettingsUseCase({ settings, sites, siteId: SITE });

    const result = unwrap(
      await update.execute({
        name: '  Bar El Aguante  ',
        address: '  Corrientes 1234  ',
        phone: ' 11-5555-5555 ',
        taxId: ' 20-12345678-9 ',
      }),
    );
    expect(result).toEqual({
      name: 'Bar El Aguante',
      address: 'Corrientes 1234',
      phone: '11-5555-5555',
      taxId: '20-12345678-9',
    });
  });
});
