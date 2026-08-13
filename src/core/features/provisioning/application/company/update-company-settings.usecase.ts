import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SettingsRepository } from '../../../auth/application/ports/settings.repository.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import { BusinessRuleError, type AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { SiteRepository } from '../ports/site.repository.js';
import {
  COMPANY_ADDRESS_KEY,
  COMPANY_PHONE_KEY,
  COMPANY_TAX_ID_KEY,
  type CompanySettings,
} from './company-settings.js';

export interface UpdateCompanySettingsInput {
  readonly name: string;
  readonly address: string;
  readonly phone: string;
  readonly taxId: string;
}

export interface UpdateCompanySettingsDependencies {
  readonly settings: SettingsRepository;
  readonly sites: SiteRepository;
  readonly siteId: SiteId;
}

/**
 * Datos del negocio (docs 06/08: falta contra la propuesta comercial): el
 * nombre reutiliza `SiteRepository` para no duplicar lo que ya pide el
 * asistente de primera configuracion; direccion/telefono/CUIT son nuevos y
 * se imprimen en el encabezado del ticket sin que el operador tenga que
 * escribirlos a mano en la plantilla.
 */
export class UpdateCompanySettingsUseCase implements UseCase<
  UpdateCompanySettingsInput,
  CompanySettings
> {
  constructor(private readonly deps: UpdateCompanySettingsDependencies) {}

  async execute(input: UpdateCompanySettingsInput): Promise<Result<CompanySettings, AppError>> {
    const name = input.name.trim();
    if (name.length === 0) {
      return err(new BusinessRuleError('COMPANY_NAME_REQUIRED', 'El local necesita un nombre'));
    }

    const address = input.address.trim();
    const phone = input.phone.trim();
    const taxId = input.taxId.trim();

    await Promise.all([
      this.deps.sites.rename(this.deps.siteId, name),
      this.deps.settings.set(COMPANY_ADDRESS_KEY, address),
      this.deps.settings.set(COMPANY_PHONE_KEY, phone),
      this.deps.settings.set(COMPANY_TAX_ID_KEY, taxId),
    ]);

    return ok({ name, address, phone, taxId });
  }
}
