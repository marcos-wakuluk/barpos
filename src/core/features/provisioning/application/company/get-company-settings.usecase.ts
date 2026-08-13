import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SettingsRepository } from '../../../auth/application/ports/settings.repository.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { SiteRepository } from '../ports/site.repository.js';
import {
  COMPANY_ADDRESS_KEY,
  COMPANY_PHONE_KEY,
  COMPANY_TAX_ID_KEY,
  type CompanySettings,
} from './company-settings.js';

export interface GetCompanySettingsDependencies {
  readonly settings: SettingsRepository;
  readonly sites: SiteRepository;
  readonly siteId: SiteId;
}

export class GetCompanySettingsUseCase implements UseCase<void, CompanySettings> {
  constructor(private readonly deps: GetCompanySettingsDependencies) {}

  async execute(): Promise<Result<CompanySettings, AppError>> {
    const [name, address, phone, taxId] = await Promise.all([
      this.deps.sites.getName(this.deps.siteId),
      this.deps.settings.get(COMPANY_ADDRESS_KEY),
      this.deps.settings.get(COMPANY_PHONE_KEY),
      this.deps.settings.get(COMPANY_TAX_ID_KEY),
    ]);

    return ok({
      name: name ?? '',
      address: address ?? '',
      phone: phone ?? '',
      taxId: taxId ?? '',
    });
  }
}
