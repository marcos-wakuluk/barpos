import { asId, type BackupRecordId } from '../../../shared/kernel/branded-id.js';
import type { BackupRecord } from '../application/backup-record.js';
import type { BackupRepository } from '../application/ports/backup.repository.js';

export class InMemoryBackupRepository implements BackupRepository {
  readonly items = new Map<string, BackupRecord>();

  append(record: BackupRecord): Promise<void> {
    this.items.set(record.id, record);
    return Promise.resolve();
  }

  listRecent(limit: number): Promise<readonly BackupRecord[]> {
    return Promise.resolve(
      [...this.items.values()]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit),
    );
  }

  findById(id: BackupRecordId): Promise<BackupRecord | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  delete(id: BackupRecordId): Promise<void> {
    this.items.delete(id);
    return Promise.resolve();
  }
}

export const buildBackupRecord = (
  overrides: Partial<Omit<BackupRecord, 'id'>> & { id?: string } = {},
): BackupRecord => ({
  id: asId<BackupRecordId>(overrides.id ?? `backup-${Math.random().toString(36).slice(2)}`),
  path: overrides.path ?? '/backups/backup-1.db',
  sizeBytes: overrides.sizeBytes ?? 1024,
  kind: overrides.kind ?? 'MANUAL',
  status: overrides.status ?? 'OK',
  checksum: overrides.checksum ?? 'abc123',
  verifiedAt: overrides.verifiedAt ?? new Date('2026-07-27T23:00:00Z'),
  error: overrides.error ?? null,
  createdAt: overrides.createdAt ?? new Date('2026-07-27T23:00:00Z'),
});
