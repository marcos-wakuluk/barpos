import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import { asId, type BackupRecordId } from '../../../shared/kernel/branded-id.js';
import { BackupKind, BackupStatus, type BackupRecord } from '../application/backup-record.js';
import type { BackupRepository } from '../application/ports/backup.repository.js';

interface BackupRow {
  id: string;
  path: string;
  sizeBytes: number;
  kind: string;
  status: string;
  checksum: string | null;
  verifiedAt: Date | null;
  error: string | null;
  createdAt: Date;
}

const toRecord = (row: BackupRow): BackupRecord => ({
  id: asId<BackupRecordId>(row.id),
  path: row.path,
  sizeBytes: row.sizeBytes,
  kind: row.kind === BackupKind.SCHEDULED ? BackupKind.SCHEDULED : BackupKind.MANUAL,
  status: row.status === BackupStatus.OK ? BackupStatus.OK : BackupStatus.FAILED,
  checksum: row.checksum,
  verifiedAt: row.verifiedAt,
  error: row.error,
  createdAt: row.createdAt,
});

export class PrismaBackupRepository implements BackupRepository {
  constructor(private readonly context: PrismaContext) {}

  async append(record: BackupRecord): Promise<void> {
    await this.context.client.backupRecord.create({
      data: {
        id: record.id,
        path: record.path,
        sizeBytes: record.sizeBytes,
        kind: record.kind,
        status: record.status,
        checksum: record.checksum,
        verifiedAt: record.verifiedAt,
        error: record.error,
        createdAt: record.createdAt,
      },
    });
  }

  async listRecent(limit: number): Promise<readonly BackupRecord[]> {
    const rows = await this.context.client.backupRecord.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return (rows as BackupRow[]).map(toRecord);
  }

  async findById(id: BackupRecordId): Promise<BackupRecord | null> {
    const row = await this.context.client.backupRecord.findUnique({ where: { id } });
    return row === null ? null : toRecord(row);
  }

  async delete(id: BackupRecordId): Promise<void> {
    await this.context.client.backupRecord.delete({ where: { id } });
  }
}
