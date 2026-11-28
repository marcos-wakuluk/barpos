import type { UseCase } from '../../../shared/application/use-case.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { Logger } from '../../../shared/kernel/logger.js';
import { isErr } from '../../../shared/kernel/result.js';
import { BackupKind, BackupStatus, type BackupRecord } from './backup-record.js';
import type { CreateBackupInput } from './create-backup.usecase.js';
import { isDailyBackupDue } from './daily-schedule.js';
import type { BackupRepository } from './ports/backup.repository.js';
import type { PruneBackupsInput, PruneBackupsResult } from './prune-backups.usecase.js';
import type { RetentionPolicy } from './retention-policy.js';

export interface AutomaticBackupSettings {
  readonly onCashClose: boolean;
  readonly daily: boolean;
  readonly dailyAtHour: number;
  readonly retention: RetentionPolicy;
}

export interface AutomaticBackupsDependencies {
  readonly create: UseCase<CreateBackupInput, BackupRecord>;
  readonly prune: UseCase<PruneBackupsInput, PruneBackupsResult>;
  readonly backups: BackupRepository;
  /** Se lee en cada corrida: cambiar la configuracion no exige reiniciar. */
  readonly settings: () => AutomaticBackupSettings;
  readonly clock: Clock;
  readonly logger: Logger;
}

/** Alcanza para encontrar la copia que cubre el horario del dia. */
const RECENT_LIMIT = 30;

/**
 * Backups sin que nadie apriete un boton (CU-SYS-6): al cerrar la caja y una
 * vez por dia, aplicando la retencion despues de cada copia buena.
 *
 * Ningun metodo rechaza: un backup que falla se registra, pero jamas hace
 * fallar un cierre de caja ni voltea la aplicacion.
 */
export class AutomaticBackups {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly deps: AutomaticBackupsDependencies) {}

  onCashClose(): Promise<void> {
    return this.enqueue(async () => {
      if (this.deps.settings().onCashClose) {
        await this.backupAndPrune();
      }
    });
  }

  runDailyIfDue(): Promise<void> {
    return this.enqueue(async () => {
      const { daily, dailyAtHour } = this.deps.settings();
      if (!daily) {
        return;
      }
      const records = await this.deps.backups.listRecent(RECENT_LIMIT);
      if (isDailyBackupDue(records, this.deps.clock.now(), dailyAtHour)) {
        await this.backupAndPrune();
      }
    });
  }

  /** Para el apagado: la base no se cierra con una copia a medio hacer. */
  whenIdle(): Promise<void> {
    return this.queue;
  }

  /** De a una: dos copias simultaneas competirian por el checkpoint. */
  private enqueue(task: () => Promise<void>): Promise<void> {
    this.queue = this.queue.then(task).catch((error: unknown) => {
      this.deps.logger.error('Fallo el backup automatico', error);
    });
    return this.queue;
  }

  private async backupAndPrune(): Promise<void> {
    const created = await this.deps.create.execute({ kind: BackupKind.SCHEDULED });
    if (isErr(created)) {
      this.deps.logger.error('Fallo el backup automatico', created.error);
      return;
    }
    // Sin una copia nueva que sirva, no se borra ninguna de las anteriores.
    if (created.value.status !== BackupStatus.OK) {
      this.deps.logger.error('El backup automatico no paso la verificacion', undefined, {
        path: created.value.path,
      });
      return;
    }
    this.deps.logger.info('Backup automatico creado', { path: created.value.path });

    const pruned = await this.deps.prune.execute({
      policy: this.deps.settings().retention,
      now: this.deps.clock.now(),
    });
    if (isErr(pruned)) {
      this.deps.logger.error('Fallo la limpieza de backups viejos', pruned.error);
    }
  }
}
