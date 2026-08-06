import { app as electronApp } from 'electron';
import { asId, type BackupRecordId } from '@core/shared/kernel/branded-id.js';
import { unwrap } from '@core/shared/kernel/result.js';
import type { Application } from '../../bootstrap/application.js';
import { toBackupDto } from '../../backup/backup.presenter.js';
import type { IpcRouter } from '../ipc-router.js';

export const registerBackupHandlers = (router: IpcRouter, app: Application): void => {
  const { backup } = app;

  router
    .register('backups.list', async () => unwrap(await backup.list.execute()).map(toBackupDto))

    .register('backups.create', async () => toBackupDto(unwrap(await backup.create.execute({}))))

    .register('backups.prune', async () => unwrap(await backup.prune.execute({})))

    /**
     * Restaurar exige la base cerrada (docs de `RestoreBackupUseCase`): se
     * cierra la conexion viva, se restaura el archivo, y se relanza la
     * aplicacion. El `setTimeout` deja que la respuesta IPC llegue al
     * renderer antes de que el proceso termine.
     */
    .register('backups.restore', async (input) => {
      const result = unwrap(
        await backup.restore.execute({ backupId: asId<BackupRecordId>(input.backupId) }),
      );

      await app.context.database.close();
      setTimeout(() => {
        electronApp.relaunch();
        electronApp.exit(0);
      }, 300);

      return result;
    });
};
