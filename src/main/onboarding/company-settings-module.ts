import { GetCompanySettingsUseCase } from '@core/features/provisioning/application/company/get-company-settings.usecase.js';
import { UpdateCompanySettingsUseCase } from '@core/features/provisioning/application/company/update-company-settings.usecase.js';
import { PrismaSiteRepository } from '@core/features/provisioning/infrastructure/prisma-site.repository.js';
import type { SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface CompanySettingsModule {
  readonly get: GetCompanySettingsUseCase;
  readonly update: UpdateCompanySettingsUseCase;
}

export const createCompanySettingsModule = (
  context: AppContext,
  container: DomainContainer,
  siteId: SiteId,
): CompanySettingsModule => {
  const sites = new PrismaSiteRepository(context.database.context);
  const { settings } = container;

  return {
    get: new GetCompanySettingsUseCase({ settings, sites, siteId }),
    update: new UpdateCompanySettingsUseCase({ settings, sites, siteId }),
  };
};
