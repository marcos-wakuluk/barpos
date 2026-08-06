import { z } from 'zod';

export const BackupKindSchema = z.enum(['MANUAL', 'SCHEDULED']);
export const BackupStatusSchema = z.enum(['OK', 'FAILED']);

export const BackupRecordSchema = z.object({
  id: z.string(),
  path: z.string(),
  sizeBytes: z.number().int(),
  kind: BackupKindSchema,
  status: BackupStatusSchema,
  checksum: z.string().nullable(),
  verifiedAt: z.string().nullable(),
  error: z.string().nullable(),
  createdAt: z.string(),
});

export const RestoreBackupInputSchema = z.object({
  backupId: z.string().min(1),
});

export const RestoreBackupResultSchema = z.object({
  restoredFrom: z.string(),
  preRestoreArchivePath: z.string(),
});

export const PruneBackupsResultSchema = z.object({
  deletedCount: z.number().int(),
});

export type BackupRecordDto = z.infer<typeof BackupRecordSchema>;
