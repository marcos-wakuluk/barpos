import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SettingsRepository } from '../../../auth/application/ports/settings.repository.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import { BusinessRuleError, type AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { SiteRepository } from '../ports/site.repository.js';
import { ONBOARDING_COMPLETED_KEY, type OnboardingStatus } from './onboarding-status.js';

export interface CompleteOnboardingInput {
  readonly siteName: string;
}

export interface CompleteOnboardingDependencies {
  readonly settings: SettingsRepository;
  readonly sites: SiteRepository;
  readonly siteId: SiteId;
}

/**
 * Cierra el asistente de primera configuracion (docs/07, X-07): el nombre del
 * local queda escrito y la instalacion no vuelve a mostrar el asistente.
 */
export class CompleteOnboardingUseCase implements UseCase<
  CompleteOnboardingInput,
  OnboardingStatus
> {
  constructor(private readonly deps: CompleteOnboardingDependencies) {}

  async execute(input: CompleteOnboardingInput): Promise<Result<OnboardingStatus, AppError>> {
    const name = input.siteName.trim();
    if (name.length === 0) {
      return err(
        new BusinessRuleError('ONBOARDING_SITE_NAME_REQUIRED', 'El local necesita un nombre'),
      );
    }

    await this.deps.sites.rename(this.deps.siteId, name);
    await this.deps.settings.set(ONBOARDING_COMPLETED_KEY, 'true');

    return ok({ completed: true, siteName: name });
  }
}
