import { unlinkSync } from 'node:fs';
import type { UseCase } from '../../../shared/application/use-case.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import type { BackupRepository } from './ports/backup.repository.js';
import {
  DEFAULT_RETENTION,
  selectBackupsToPrune,
  type RetentionPolicy,
} from './retention-policy.js';

export interface PruneBackupsInput {
  readonly policy?: RetentionPolicy;
  readonly now?: Date;
}

export interface PruneBackupsResult {
  readonly deletedCount: number;
}

/** Aplica la retencion GFS: borra archivo y registro de lo que ya no hace falta conservar. */
export class PruneBackupsUseCase implements UseCase<PruneBackupsInput, PruneBackupsResult> {
  constructor(private readonly backups: BackupRepository) {}

  async execute(input: PruneBackupsInput): Promise<Result<PruneBackupsResult, AppError>> {
    const records = await this.backups.listRecent(Number.MAX_SAFE_INTEGER);
    const toPrune = selectBackupsToPrune(
      records,
      input.policy ?? DEFAULT_RETENTION,
      input.now ?? new Date(),
    );

    for (const record of toPrune) {
      try {
        unlinkSync(record.path);
      } catch {
        // El archivo puede ya no existir; lo que importa es que el registro no quede huerfano.
      }
      await this.backups.delete(record.id);
    }

    return ok({ deletedCount: toPrune.length });
  }
}
