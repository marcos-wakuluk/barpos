import type { BackupRecordId } from '../../../../shared/kernel/branded-id.js';
import type { BackupRecord } from '../backup-record.js';

/** Backups no llevan `siteId`: son del respaldo de la instalacion entera, no de un sitio. */
export interface BackupRepository {
  append(record: BackupRecord): Promise<void>;
  listRecent(limit: number): Promise<readonly BackupRecord[]>;
  findById(id: BackupRecordId): Promise<BackupRecord | null>;
  delete(id: BackupRecordId): Promise<void>;
}
