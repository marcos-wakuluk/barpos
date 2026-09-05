import { z } from 'zod';
import {
  BackupRecordSchema,
  PruneBackupsResultSchema,
  RestoreBackupInputSchema,
  RestoreBackupResultSchema,
} from '../dto/backup.dto.js';
import { CompanySettingsSchema, UpdateCompanySettingsInputSchema } from '../dto/company.dto.js';
import { CompleteOnboardingInputSchema, OnboardingStatusSchema } from '../dto/onboarding.dto.js';
import {
  PrinterDeviceSchema,
  PrintJobSchema,
  TicketPreviewSchema,
  TicketTemplateSchema,
  UpdateTemplateInputSchema,
} from '../dto/printing.dto.js';
import {
  DailySummaryInputSchema,
  DailySummarySchema,
  DateRangeInputSchema,
  RangeSummaryDaySchema,
  SessionHistoryInputSchema,
  SessionHistoryPageSchema,
  VoidRowSchema,
} from '../dto/reports.dto.js';
import { AUTHENTICATED, requires, type IpcAccess } from './access.js';

interface IpcProcedure {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly access: IpcAccess;
}

/**
 * Canales de reportes y backups. Separado de `contract.ts` por el mismo
 * motivo que `pos-contract.ts`: no exceder el limite de lineas del linter.
 */
export const opsContract = {
  // ── Reportes ───────────────────────────────────────────────────────────
  'reports.daily': {
    input: DailySummaryInputSchema,
    output: DailySummarySchema,
    access: requires('report.read'),
  },
  'reports.range': {
    input: DateRangeInputSchema,
    output: z.array(RangeSummaryDaySchema),
    access: requires('report.read'),
  },
  'reports.sessions': {
    input: SessionHistoryInputSchema,
    output: SessionHistoryPageSchema,
    access: requires('report.read'),
  },
  'reports.voids': {
    input: DateRangeInputSchema,
    output: z.array(VoidRowSchema),
    access: requires('report.read'),
  },

  // ── Backups ────────────────────────────────────────────────────────────
  'backups.list': {
    input: z.void(),
    output: z.array(BackupRecordSchema),
    access: requires('backup.manage'),
  },
  'backups.create': {
    input: z.void(),
    output: BackupRecordSchema,
    access: requires('backup.manage'),
  },
  'backups.prune': {
    input: z.void(),
    output: PruneBackupsResultSchema,
    access: requires('backup.manage'),
  },
  'backups.restore': {
    input: RestoreBackupInputSchema,
    output: RestoreBackupResultSchema,
    access: requires('backup.manage'),
  },

  // ── Impresion ──────────────────────────────────────────────────────────
  'printing.template.get': {
    input: z.void(),
    output: TicketTemplateSchema,
    access: AUTHENTICATED,
  },
  'printing.template.update': {
    input: UpdateTemplateInputSchema,
    output: TicketTemplateSchema,
    access: requires('settings.manage'),
  },
  'printing.jobs.list': {
    input: z.void(),
    output: z.array(PrintJobSchema),
    access: requires('settings.manage'),
  },
  'printing.preview': {
    input: z.void(),
    output: TicketPreviewSchema,
    access: AUTHENTICATED,
  },
  'printing.testPrint': {
    input: z.void(),
    output: PrintJobSchema,
    access: requires('sale.reprint'),
  },
  'printing.printers.list': {
    input: z.void(),
    output: z.array(PrinterDeviceSchema),
    access: requires('settings.manage'),
  },

  // ── Asistente de primera configuracion ────────────────────────────────
  'onboarding.status': {
    input: z.void(),
    output: OnboardingStatusSchema,
    access: AUTHENTICATED,
  },
  'onboarding.complete': {
    input: CompleteOnboardingInputSchema,
    output: OnboardingStatusSchema,
    access: requires('settings.manage'),
  },

  // ── Datos del negocio ──────────────────────────────────────────────────
  'company.settings.get': {
    input: z.void(),
    output: CompanySettingsSchema,
    access: AUTHENTICATED,
  },
  'company.settings.update': {
    input: UpdateCompanySettingsInputSchema,
    output: CompanySettingsSchema,
    access: requires('settings.manage'),
  },
} as const satisfies Record<string, IpcProcedure>;
