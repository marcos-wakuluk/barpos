import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import type { UseCase } from '../../../shared/application/use-case.js';
import {
  BusinessRuleError,
  InfrastructureError,
  type AppError,
} from '../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../shared/kernel/result.js';
import type { BackupRecordId } from '../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import { ensureDir } from '../../../shared/infrastructure/fs/atomic-file.js';
import { verifyFileIntegrity } from '../infrastructure/backup-file.service.js';
import type { BackupRepository } from './ports/backup.repository.js';

export interface RestoreBackupInput {
  readonly backupId: BackupRecordId;
}

export interface RestoreBackupResult {
  readonly restoredFrom: string;
  readonly preRestoreArchivePath: string;
}

export interface RestoreBackupDependencies {
  readonly backups: BackupRepository;
  readonly databaseFile: string;
  readonly backupsDir: string;
  readonly clock: Clock;
}

/**
 * Restauracion guiada con archivado previo (docs/07, X-03).
 *
 * Precondicion que el llamador debe garantizar: **la base esta cerrada**. Un
 * `copyFileSync` sobre un archivo que Prisma tiene abierto en WAL es
 * exactamente el tipo de corrupcion que un backup deberia prevenir, no causar.
 * Por eso este caso de uso no vive detras de un canal IPC comun: el handler
 * cierra la base, restaura, y relanza la aplicacion (`main/index.ts`).
 */
export class RestoreBackupUseCase implements UseCase<RestoreBackupInput, RestoreBackupResult> {
  constructor(private readonly deps: RestoreBackupDependencies) {}

  async execute(input: RestoreBackupInput): Promise<Result<RestoreBackupResult, AppError>> {
    const record = await this.deps.backups.findById(input.backupId);
    if (record === null) {
      return err(
        new BusinessRuleError('BACKUP_NOT_FOUND', 'Backup inexistente', { id: input.backupId }),
      );
    }

    if (!verifyFileIntegrity(record.path)) {
      return err(
        new InfrastructureError(
          'BACKUP_CORRUPTED',
          'El backup no paso la verificacion de integridad',
          {
            path: record.path,
          },
        ),
      );
    }

    ensureDir(this.deps.backupsDir);
    const stamp = this.deps.clock.now().toISOString().replace(/[:.]/g, '-');
    const preRestoreArchivePath = join(this.deps.backupsDir, `pre-restore-${stamp}.db`);

    try {
      // Se archiva lo que habia antes de tocar nada: si la restauracion sale
      // mal, la base de esta noche no se perdio, solo quedo en otro archivo.
      copyFileSync(this.deps.databaseFile, preRestoreArchivePath);
      copyFileSync(record.path, this.deps.databaseFile);
    } catch (cause) {
      throw new InfrastructureError('BACKUP_RESTORE_FAILED', 'No se pudo restaurar el backup', {
        cause: String(cause),
      });
    }

    return ok({ restoredFrom: record.path, preRestoreArchivePath });
  }
}
