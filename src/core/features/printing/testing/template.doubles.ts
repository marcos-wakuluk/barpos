import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { TicketTemplate } from '../domain/ticket-template.js';
import type { TicketTemplateRepository } from '../application/ports/ticket-template.repository.js';

export class InMemoryTicketTemplateRepository implements TicketTemplateRepository {
  readonly items = new Map<string, TicketTemplate>();

  findDefault(siteId: SiteId): Promise<TicketTemplate | null> {
    const found = [...this.items.values()].find((t) => t.siteId === siteId && t.isDefault);
    return Promise.resolve(found ?? null);
  }

  save(template: TicketTemplate): Promise<void> {
    this.items.set(template.id, template);
    return Promise.resolve();
  }
}
