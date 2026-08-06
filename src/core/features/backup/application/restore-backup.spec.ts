import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SqliteDatabase from 'better-sqlite3';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { isErr, unwrap } from '../../../shared/kernel/result.js';
import { InMemoryBackupRepository, buildBackupRecord } from '../testing/backup.doubles.js';
import { RestoreBackupUseCase } from './restore-backup.usecase.js';

const createSqliteFile = (path: string, content: string): void => {
  const db = new SqliteDatabase(path);
  db.exec('CREATE TABLE t (v TEXT);');
  db.prepare('INSERT INTO t VALUES (?)').run(content);
  db.close();
};

describe('RestoreBackupUseCase', () => {
  let dir: string;
  let databaseFile: string;
  let backupsDir: string;
  let backups: InMemoryBackupRepository;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-restore-'));
    databaseFile = join(dir, 'live.db');
    backupsDir = join(dir, 'backups');
    backups = new InMemoryBackupRepository();

    createSqliteFile(databaseFile, 'estado-actual');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('archiva la base actual y restaura desde el backup', async () => {
    const backupFile = join(dir, 'backup-good.db');
    createSqliteFile(backupFile, 'estado-del-backup');
    const record = buildBackupRecord({ id: 'good', path: backupFile });
    await backups.append(record);

    const restore = new RestoreBackupUseCase({
      backups,
      databaseFile,
      backupsDir,
      clock: new FixedClock(new Date('2026-07-27T23:00:00Z')),
    });

    const result = unwrap(await restore.execute({ backupId: record.id }));

    expect(existsSync(result.preRestoreArchivePath)).toBe(true);
    const archived = new SqliteDatabase(result.preRestoreArchivePath, { readonly: true });
    const archivedRow = archived.prepare('SELECT v FROM t').get() as { v: string };
    archived.close();
    expect(archivedRow.v).toBe('estado-actual');

    const restored = new SqliteDatabase(databaseFile, { readonly: true });
    const restoredRow = restored.prepare('SELECT v FROM t').get() as { v: string };
    restored.close();
    expect(restoredRow.v).toBe('estado-del-backup');
  });

  it('rechaza restaurar un backup inexistente', async () => {
    const restore = new RestoreBackupUseCase({
      backups,
      databaseFile,
      backupsDir,
      clock: new FixedClock(new Date()),
    });

    const result = await restore.execute({ backupId: 'no-existe' as never });
    expect(isErr(result) && result.error.code).toBe('BACKUP_NOT_FOUND');
  });

  it('rechaza restaurar un backup corrupto, sin tocar la base actual', async () => {
    const corruptFile = join(dir, 'backup-corrupt.db');
    writeFileSync(corruptFile, 'no es sqlite');
    const record = buildBackupRecord({ id: 'corrupt', path: corruptFile });
    await backups.append(record);

    const restore = new RestoreBackupUseCase({
      backups,
      databaseFile,
      backupsDir,
      clock: new FixedClock(new Date()),
    });

    const result = await restore.execute({ backupId: record.id });
    expect(isErr(result) && result.error.code).toBe('BACKUP_CORRUPTED');

    const untouched = readFileSync(databaseFile);
    expect(untouched.length).toBeGreaterThan(0);
  });
});
