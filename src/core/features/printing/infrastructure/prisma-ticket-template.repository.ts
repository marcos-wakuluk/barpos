import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import { asId, type SiteId, type TicketTemplateId } from '../../../shared/kernel/branded-id.js';
import { PaperWidth, type TicketTemplate } from '../domain/ticket-template.js';
import type { TicketTemplateRepository } from '../application/ports/ticket-template.repository.js';

interface TicketTemplateRow {
  id: string;
  siteId: string;
  name: string;
  paperWidth: string;
  header: string;
  footer: string;
  logoPath: string | null;
  showTime: boolean;
  showCashier: boolean;
  copies: number;
  isDefault: boolean;
}

const toEntity = (row: TicketTemplateRow): TicketTemplate => ({
  id: asId<TicketTemplateId>(row.id),
  siteId: asId<SiteId>(row.siteId),
  name: row.name,
  paperWidth: row.paperWidth === PaperWidth.MM_80 ? PaperWidth.MM_80 : PaperWidth.MM_58,
  header: row.header,
  footer: row.footer,
  logoPath: row.logoPath,
  showTime: row.showTime,
  showCashier: row.showCashier,
  copies: row.copies,
  isDefault: row.isDefault,
});

export class PrismaTicketTemplateRepository implements TicketTemplateRepository {
  constructor(private readonly context: PrismaContext) {}

  async findDefault(siteId: SiteId): Promise<TicketTemplate | null> {
    const row = await this.context.client.ticketTemplate.findFirst({
      where: { siteId, isDefault: true },
    });
    return row === null ? null : toEntity(row);
  }

  async save(template: TicketTemplate): Promise<void> {
    await this.context.client.ticketTemplate.upsert({
      where: { id: template.id },
      create: {
        id: template.id,
        siteId: template.siteId,
        name: template.name,
        paperWidth: template.paperWidth,
        header: template.header,
        footer: template.footer,
        logoPath: template.logoPath,
        showTime: template.showTime,
        showCashier: template.showCashier,
        copies: template.copies,
        isDefault: template.isDefault,
      },
      update: {
        name: template.name,
        paperWidth: template.paperWidth,
        header: template.header,
        footer: template.footer,
        logoPath: template.logoPath,
        showTime: template.showTime,
        showCashier: template.showCashier,
        copies: template.copies,
        isDefault: template.isDefault,
      },
    });
  }
}
