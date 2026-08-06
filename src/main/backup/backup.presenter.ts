import type { BackupRecord } from '@core/features/backup/application/backup-record.js';
import type { BackupRecordDto } from '@contracts/dto/backup.dto.js';

export const toBackupDto = (record: BackupRecord): BackupRecordDto => ({
  id: record.id,
  path: record.path,
  sizeBytes: record.sizeBytes,
  kind: record.kind,
  status: record.status,
  checksum: record.checksum,
  verifiedAt: record.verifiedAt?.toISOString() ?? null,
  error: record.error,
  createdAt: record.createdAt.toISOString(),
});
