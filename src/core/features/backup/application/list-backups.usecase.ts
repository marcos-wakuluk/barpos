import type { UseCase } from '../../../shared/application/use-case.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import type { BackupRecord } from './backup-record.js';
import type { BackupRepository } from './ports/backup.repository.js';

const DEFAULT_LIMIT = 30;

export class ListBackupsUseCase implements UseCase<void, readonly BackupRecord[]> {
  constructor(private readonly backups: BackupRepository) {}

  async execute(): Promise<Result<readonly BackupRecord[], AppError>> {
    return ok(await this.backups.listRecent(DEFAULT_LIMIT));
  }
}
