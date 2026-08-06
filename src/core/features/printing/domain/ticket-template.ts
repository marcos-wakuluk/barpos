import type { SiteId, TicketTemplateId } from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError } from '../../../shared/kernel/errors.js';
import { PaperWidth } from './ticket-data.js';

export interface TicketTemplate {
  readonly id: TicketTemplateId;
  readonly siteId: SiteId;
  readonly name: string;
  readonly paperWidth: PaperWidth;
  readonly header: string;
  readonly footer: string;
  readonly logoPath: string | null;
  readonly showTime: boolean;
  readonly showCashier: boolean;
  readonly copies: number;
  readonly isDefault: boolean;
}

/** Copias fuera de este rango son casi siempre un typo, no una decision del cliente. */
const MAX_COPIES = 5;

export const assertValidCopies = (copies: number): number => {
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) {
    throw new BusinessRuleError(
      'TICKET_TEMPLATE_INVALID_COPIES',
      `Las copias deben ser un entero entre 1 y ${MAX_COPIES}`,
      { copies },
    );
  }
  return copies;
};

export const assertValidName = (name: string): string => {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new BusinessRuleError('TICKET_TEMPLATE_INVALID_NAME', 'La plantilla necesita un nombre');
  }
  return trimmed;
};

export { PaperWidth };
