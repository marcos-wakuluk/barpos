import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SettingsRepository } from '../../../auth/application/ports/settings.repository.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { SiteRepository } from '../ports/site.repository.js';
import { ONBOARDING_COMPLETED_KEY, type OnboardingStatus } from './onboarding-status.js';

export interface GetOnboardingStatusDependencies {
  readonly settings: SettingsRepository;
  readonly sites: SiteRepository;
  readonly siteId: SiteId;
}

export class GetOnboardingStatusUseCase implements UseCase<void, OnboardingStatus> {
  constructor(private readonly deps: GetOnboardingStatusDependencies) {}

  async execute(): Promise<Result<OnboardingStatus, AppError>> {
    const [completedFlag, siteName] = await Promise.all([
      this.deps.settings.get(ONBOARDING_COMPLETED_KEY),
      this.deps.sites.getName(this.deps.siteId),
    ]);

    return ok({ completed: completedFlag === 'true', siteName: siteName ?? '' });
  }
}
