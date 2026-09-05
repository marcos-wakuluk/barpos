import { z } from 'zod';

export const PaperWidthSchema = z.enum(['MM_58', 'MM_80']);

export const TicketTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  paperWidth: PaperWidthSchema,
  header: z.string(),
  footer: z.string(),
  showTime: z.boolean(),
  showCashier: z.boolean(),
  copies: z.number().int(),
});

export const UpdateTemplateInputSchema = z.object({
  name: z.string().min(1).optional(),
  paperWidth: PaperWidthSchema.optional(),
  header: z.string().optional(),
  footer: z.string().optional(),
  showTime: z.boolean().optional(),
  showCashier: z.boolean().optional(),
  copies: z.number().int().min(1).max(5).optional(),
});

export const PrintJobStatusSchema = z.enum(['PENDING', 'PRINTED', 'FAILED']);
export const PrintJobKindSchema = z.enum(['TICKET', 'TEST']);

export const PrintJobSchema = z.object({
  id: z.string(),
  kind: PrintJobKindSchema,
  status: PrintJobStatusSchema,
  attempts: z.number().int(),
  lastError: z.string().nullable(),
  createdAt: z.string(),
  printedAt: z.string().nullable(),
});

export const TicketPreviewSchema = z.object({
  text: z.string(),
});

export const PrinterDeviceSchema = z.object({
  name: z.string(),
  displayName: z.string(),
});

export type TicketTemplateDto = z.infer<typeof TicketTemplateSchema>;
export type PrintJobDto = z.infer<typeof PrintJobSchema>;
export type PrinterDeviceDto = z.infer<typeof PrinterDeviceSchema>;
