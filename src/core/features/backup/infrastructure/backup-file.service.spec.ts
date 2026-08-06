import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import SqliteDatabase from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaTransactionClient } from '../../../shared/infrastructure/prisma/prisma-context.js';
import { applyPragmas } from '../../../shared/infrastructure/prisma/sqlite-pragmas.js';
import { BackupFileService, sha256File, verifyFileIntegrity } from './backup-file.service.js';

const TUNING = { busyTimeoutMs: 5000, cacheSizeMb: 16 };

// No se instancia un PrismaClient real: el adapter better-sqlite3 de Prisma
// arrastra su propio binario nativo, y en este workspace no coincide el ABI
// con el better-sqlite3 del proyecto. Un doble minimo alcanza: lo unico que
// el servicio necesita de Prisma aca es ejecutar el checkpoint.
const fakePrismaOver = (raw: SqliteDatabase.Database): PrismaTransactionClient =>
  ({
    $executeRawUnsafe: (sql: string) => {
      raw.exec(sql);
      return Promise.resolve(0);
    },
  }) as unknown as PrismaTransactionClient;

describe('BackupFileService', () => {
  let dir: string;
  let dbFile: string;
  let backupsDir: string;
  let raw: SqliteDatabase.Database;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-backup-'));
    dbFile = join(dir, 'test.db');
    backupsDir = join(dir, 'backups');

    raw = new SqliteDatabase(dbFile);
    applyPragmas(raw, TUNING);
    raw.exec('CREATE TABLE productos (id TEXT PRIMARY KEY, nombre TEXT);');
    raw.prepare('INSERT INTO productos VALUES (?, ?)').run('1', 'Quilmes');
  });

  afterEach(() => {
    raw.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('crea una copia consistente, con checksum e integridad verificada', async () => {
    const service = new BackupFileService(dbFile, backupsDir);
    const snapshot = await service.createSnapshot(
      fakePrismaOver(raw),
      new Date('2026-07-27T23:00:00Z'),
    );

    expect(snapshot.integrityOk).toBe(true);
    expect(snapshot.sizeBytes).toBeGreaterThan(0);
    expect(snapshot.checksum).toBe(sha256File(snapshot.path));

    const copy = new SqliteDatabase(snapshot.path, { readonly: true });
    const row = copy.prepare('SELECT nombre FROM productos WHERE id = ?').get('1') as
      { nombre: string } | undefined;
    copy.close();
    expect(row?.nombre).toBe('Quilmes');
  });

  it('detecta un archivo corrupto', () => {
    const corrupt = join(dir, 'corrupt.db');
    writeFileSync(corrupt, 'esto no es una base sqlite');

    expect(verifyFileIntegrity(corrupt)).toBe(false);
  });
});
