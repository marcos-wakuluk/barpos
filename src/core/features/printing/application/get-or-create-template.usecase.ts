import type { UseCase } from '../../../shared/application/use-case.js';
import { asId, type SiteId, type TicketTemplateId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../shared/kernel/id.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { PaperWidth, type TicketTemplate } from '../domain/ticket-template.js';
import type { TicketTemplateRepository } from './ports/ticket-template.repository.js';

export interface GetOrCreateTemplateDependencies {
  readonly templates: TicketTemplateRepository;
  readonly ids: IdGenerator;
  readonly siteId: SiteId;
}

/**
 * Trae la plantilla por defecto del sitio, o crea una con valores razonables
 * si todavia no existe: la pantalla de ajustes no puede empezar de un formulario
 * vacio sin registro alguno detras.
 */
export class GetOrCreateTemplateUseCase implements UseCase<void, TicketTemplate> {
  constructor(private readonly deps: GetOrCreateTemplateDependencies) {}

  async execute(): Promise<Result<TicketTemplate, AppError>> {
    const existing = await this.deps.templates.findDefault(this.deps.siteId);
    if (existing !== null) {
      return ok(existing);
    }

    const template: TicketTemplate = {
      id: asId<TicketTemplateId>(this.deps.ids.next()),
      siteId: this.deps.siteId,
      name: 'Ticket estandar',
      paperWidth: PaperWidth.MM_58,
      header: 'BAR POS\n',
      footer: '\nGracias por su compra\n',
      logoPath: null,
      showTime: true,
      showCashier: false,
      copies: 1,
      isDefault: true,
    };

    await this.deps.templates.save(template);
    return ok(template);
  }
}
