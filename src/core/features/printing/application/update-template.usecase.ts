import type { UseCase } from '../../../shared/application/use-case.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../shared/kernel/result.js';
import { NotFoundError } from '../../../shared/kernel/errors.js';
import {
  assertValidCopies,
  assertValidName,
  type PaperWidth,
  type TicketTemplate,
} from '../domain/ticket-template.js';
import type { TicketTemplateRepository } from './ports/ticket-template.repository.js';

export interface UpdateTemplateInput {
  readonly name?: string;
  readonly paperWidth?: PaperWidth;
  readonly header?: string;
  readonly footer?: string;
  readonly showTime?: boolean;
  readonly showCashier?: boolean;
  readonly copies?: number;
}

export interface UpdateTemplateDependencies {
  readonly templates: TicketTemplateRepository;
  readonly siteId: SiteId;
}

export class UpdateTemplateUseCase implements UseCase<UpdateTemplateInput, TicketTemplate> {
  constructor(private readonly deps: UpdateTemplateDependencies) {}

  async execute(input: UpdateTemplateInput): Promise<Result<TicketTemplate, AppError>> {
    const current = await this.deps.templates.findDefault(this.deps.siteId);
    if (current === null) {
      return err(
        new NotFoundError('TICKET_TEMPLATE_NOT_FOUND', 'No hay una plantilla configurada'),
      );
    }

    const updated: TicketTemplate = {
      ...current,
      name: input.name === undefined ? current.name : assertValidName(input.name),
      paperWidth: input.paperWidth ?? current.paperWidth,
      header: input.header ?? current.header,
      footer: input.footer ?? current.footer,
      showTime: input.showTime ?? current.showTime,
      showCashier: input.showCashier ?? current.showCashier,
      copies: input.copies === undefined ? current.copies : assertValidCopies(input.copies),
    };

    await this.deps.templates.save(updated);
    return ok(updated);
  }
}
