import { z } from 'zod';
import {
  BackupRecordSchema,
  PruneBackupsResultSchema,
  RestoreBackupInputSchema,
  RestoreBackupResultSchema,
} from '../dto/backup.dto.js';
import {
  DailySummaryInputSchema,
  DailySummarySchema,
  DateRangeInputSchema,
  RangeSummaryDaySchema,
  SessionHistoryInputSchema,
  SessionHistoryPageSchema,
  VoidRowSchema,
} from '../dto/reports.dto.js';
import { requires, type IpcAccess } from './access.js';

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
} as const satisfies Record<string, IpcProcedure>;
