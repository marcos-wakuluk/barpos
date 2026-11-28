import { AutomaticBackups } from '@core/features/backup/application/automatic-backups.js';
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
  readonly automatic: AutomaticBackups;
}

export const createBackupModule = (
  context: AppContext,
  container: DomainContainer,
): BackupModule => {
  const { backups } = container.repositories;
  const fileService = new BackupFileService(context.paths.databaseFile, context.paths.backupsDir);

  const create = new CreateBackupUseCase({
    fileService,
    backups,
    context: context.database.context,
    ids: context.ids,
    clock: context.clock,
  });
  const prune = new PruneBackupsUseCase(backups);
  const automatic = new AutomaticBackups({
    create,
    prune,
    backups,
    settings: () => {
      const config = context.config.get().backup;
      return {
        onCashClose: config.autoOnCashClose,
        daily: config.autoDaily,
        dailyAtHour: config.dailyAtHour,
        retention: {
          dailyDays: config.keepDaily,
          weeklyWeeks: config.keepWeekly,
          monthlyMonths: config.keepMonthly,
        },
      };
    },
    clock: context.clock,
    logger: context.logger,
  });

  return {
    automatic,
    create,
    list: new ListBackupsUseCase(backups),
    prune,
    restore: new RestoreBackupUseCase({
      backups,
      databaseFile: context.paths.databaseFile,
      backupsDir: context.paths.backupsDir,
      clock: context.clock,
    }),
  };
};
