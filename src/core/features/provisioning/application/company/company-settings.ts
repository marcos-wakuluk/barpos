/** Claves en `settings`: datos del negocio que se imprimen en el ticket. */
export const COMPANY_ADDRESS_KEY = 'company.address';
export const COMPANY_PHONE_KEY = 'company.phone';
export const COMPANY_TAX_ID_KEY = 'company.taxId';

export interface CompanySettings {
  /** Mismo valor que el nombre del local (`SiteRepository`): una sola fuente de verdad. */
  readonly name: string;
  readonly address: string;
  readonly phone: string;
  readonly taxId: string;
}
