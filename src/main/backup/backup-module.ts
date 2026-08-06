import { CreateBackupUseCase } from '@core/features/backup/application/create-backup.usecase.js';
import { ListBackupsUseCase } from '@core/features/backup/application/list-backups.usecase.js';
import { PruneBackupsUseCase } from '@core/features/backup/application/prune-backups.usecase.js';
import { RestoreBackupUseCase } from '@core/features/backup/application/restore-backup.usecase.js';
import { BackupFileService } from '@core/features/backup/infrastructure/backup-file.service.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface BackupModule {
  readonly create: CreateBackupUseCase;
  readonly list: ListBackupsUseCase;
  readonly prune: PruneBackupsUseCase;
  readonly restore: RestoreBackupUseCase;
}

export const createBackupModule = (
  context: AppContext,
  container: DomainContainer,
): BackupModule => {
  const { backups } = container.repositories;
  const fileService = new BackupFileService(context.paths.databaseFile, context.paths.backupsDir);

  return {
    create: new CreateBackupUseCase({
      fileService,
      backups,
      context: context.database.context,
      ids: context.ids,
      clock: context.clock,
    }),
    list: new ListBackupsUseCase(backups),
    prune: new PruneBackupsUseCase(backups),
    restore: new RestoreBackupUseCase({
      backups,
      databaseFile: context.paths.databaseFile,
      backupsDir: context.paths.backupsDir,
      clock: context.clock,
    }),
  };
};
