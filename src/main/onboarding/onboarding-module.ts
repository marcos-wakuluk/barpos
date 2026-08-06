import { CompleteOnboardingUseCase } from '@core/features/provisioning/application/onboarding/complete-onboarding.usecase.js';
import { GetOnboardingStatusUseCase } from '@core/features/provisioning/application/onboarding/get-onboarding-status.usecase.js';
import { PrismaSiteRepository } from '@core/features/provisioning/infrastructure/prisma-site.repository.js';
import type { SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface OnboardingModule {
  readonly getStatus: GetOnboardingStatusUseCase;
  readonly complete: CompleteOnboardingUseCase;
}

export const createOnboardingModule = (
  context: AppContext,
  container: DomainContainer,
  siteId: SiteId,
): OnboardingModule => {
  const sites = new PrismaSiteRepository(context.database.context);
  const { settings } = container;

  return {
    getStatus: new GetOnboardingStatusUseCase({ settings, sites, siteId }),
    complete: new CompleteOnboardingUseCase({ settings, sites, siteId }),
  };
};
