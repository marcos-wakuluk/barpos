import type { UseCase } from '../../../shared/application/use-case.js';
import { asId, type BackupRecordId } from '../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../shared/kernel/id.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import { BackupKind, BackupStatus, type BackupRecord } from './backup-record.js';
import type { BackupRepository } from './ports/backup.repository.js';
import type { BackupFileService } from '../infrastructure/backup-file.service.js';

export interface CreateBackupInput {
  readonly kind?: BackupKind;
}

export interface CreateBackupDependencies {
  readonly fileService: BackupFileService;
  readonly backups: BackupRepository;
  readonly context: PrismaContext;
  readonly ids: IdGenerator;
  readonly clock: Clock;
}

/**
 * Backup online con verificacion (docs/07, X-01). Se hace y se verifica en el
 * mismo paso: un backup que nadie compueba que abre es una promesa, no una
 * copia de seguridad.
 */
export class CreateBackupUseCase implements UseCase<CreateBackupInput, BackupRecord> {
  constructor(private readonly deps: CreateBackupDependencies) {}

  async execute(input: CreateBackupInput): Promise<Result<BackupRecord, AppError>> {
    const now = this.deps.clock.now();
    const snapshot = await this.deps.fileService.createSnapshot(this.deps.context.client, now);

    const record: BackupRecord = {
      id: asId<BackupRecordId>(this.deps.ids.next()),
      path: snapshot.path,
      sizeBytes: snapshot.sizeBytes,
      kind: input.kind ?? BackupKind.MANUAL,
      status: snapshot.integrityOk ? BackupStatus.OK : BackupStatus.FAILED,
      checksum: snapshot.checksum,
      verifiedAt: snapshot.integrityOk ? now : null,
      error: snapshot.integrityOk ? null : 'La copia no paso la verificacion de integridad',
      createdAt: now,
    };

    await this.deps.backups.append(record);
    return ok(record);
  }
}
