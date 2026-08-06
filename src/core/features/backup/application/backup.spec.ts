import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import { unwrap } from '../../../shared/kernel/result.js';
import { InMemoryBackupRepository, buildBackupRecord } from '../testing/backup.doubles.js';
import { CreateBackupUseCase } from './create-backup.usecase.js';
import { ListBackupsUseCase } from './list-backups.usecase.js';
import { BackupStatus } from './backup-record.js';

const NOW = new Date('2026-07-27T23:00:00Z');

describe('CreateBackupUseCase', () => {
  it('registra el backup como OK cuando la integridad es correcta', async () => {
    const backups = new InMemoryBackupRepository();
    const fileService = {
      createSnapshot: () =>
        Promise.resolve({
          path: '/backups/backup-1.db',
          sizeBytes: 2048,
          checksum: 'deadbeef',
          integrityOk: true,
        }),
    };

    const create = new CreateBackupUseCase({
      fileService: fileService as never,
      backups,
      context: { client: {} } as never,
      ids: new SequentialIdGenerator('backup'),
      clock: new FixedClock(NOW),
    });

    const record = unwrap(await create.execute({}));
    expect(record.status).toBe(BackupStatus.OK);
    expect(record.verifiedAt).toEqual(NOW);
    expect(backups.items.size).toBe(1);
  });

  it('registra el backup como FAILED si la integridad no pasa', async () => {
    const backups = new InMemoryBackupRepository();
    const fileService = {
      createSnapshot: () =>
        Promise.resolve({
          path: '/backups/backup-2.db',
          sizeBytes: 2048,
          checksum: 'deadbeef',
          integrityOk: false,
        }),
    };

    const create = new CreateBackupUseCase({
      fileService: fileService as never,
      backups,
      context: { client: {} } as never,
      ids: new SequentialIdGenerator('backup'),
      clock: new FixedClock(NOW),
    });

    const record = unwrap(await create.execute({}));
    expect(record.status).toBe(BackupStatus.FAILED);
    expect(record.verifiedAt).toBeNull();
    expect(record.error).not.toBeNull();
  });
});

describe('ListBackupsUseCase', () => {
  it('lista los backups mas recientes primero', async () => {
    const backups = new InMemoryBackupRepository();
    const b1 = buildBackupRecord({ id: 'b1', createdAt: new Date('2026-07-26') });
    const b2 = buildBackupRecord({ id: 'b2', createdAt: new Date('2026-07-27') });
    await backups.append(b1);
    await backups.append(b2);

    const list = new ListBackupsUseCase(backups);
    const result = unwrap(await list.execute());

    expect(result).toHaveLength(2);
    expect(result[0]?.id).toBe('b2');
  });
});
