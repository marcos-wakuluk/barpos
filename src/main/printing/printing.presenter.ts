import type { TicketTemplate } from '@core/features/printing/domain/ticket-template.js';
import type { PrintJob } from '@core/features/printing/domain/print-job.entity.js';
import type { PrintJobDto, TicketTemplateDto } from '@contracts/dto/printing.dto.js';

export const toTemplateDto = (template: TicketTemplate): TicketTemplateDto => ({
  id: template.id,
  name: template.name,
  paperWidth: template.paperWidth,
  header: template.header,
  footer: template.footer,
  showTime: template.showTime,
  showCashier: template.showCashier,
  copies: template.copies,
});

export const toPrintJobDto = (job: PrintJob): PrintJobDto => ({
  id: job.id,
  kind: job.kind,
  status: job.status,
  attempts: job.attempts,
  lastError: job.lastError,
  createdAt: job.createdAt.toISOString(),
  printedAt: job.toSnapshot().printedAt?.toISOString() ?? null,
});
