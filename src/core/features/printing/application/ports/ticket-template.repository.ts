import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { TicketTemplate } from '../../domain/ticket-template.js';

export interface TicketTemplateRepository {
  findDefault(siteId: SiteId): Promise<TicketTemplate | null>;
  save(template: TicketTemplate): Promise<void>;
}
