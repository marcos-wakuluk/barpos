import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import SqliteDatabase from 'better-sqlite3';
import { ensureDir } from '../../../shared/infrastructure/fs/atomic-file.js';
import { checkIntegrity } from '../../../shared/infrastructure/prisma/sqlite-pragmas.js';
import type { PrismaTransactionClient } from '../../../shared/infrastructure/prisma/prisma-context.js';

export interface BackupSnapshot {
  readonly path: string;
  readonly sizeBytes: number;
  readonly checksum: string;
  readonly integrityOk: boolean;
}

export const sha256File = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

/**
 * Abre el archivo en modo lectura y corre `PRAGMA integrity_check`, sin tocar
 * la conexion viva. Si ni siquiera abre como SQLite, tambien es "no paso".
 */
export const verifyFileIntegrity = (path: string): boolean => {
  let db: SqliteDatabase.Database | null = null;
  try {
    db = new SqliteDatabase(path, { readonly: true });
    return checkIntegrity(db).ok;
  } catch {
    return false;
  } finally {
    db?.close();
  }
};

/**
 * Copia consistente de la base (X-01, docs/07).
 *
 * Mismo criterio que el backup previo a migraciones (`MigrationRunner`): un
 * checkpoint completo deja el archivo principal con todas las paginas, y desde
 * ahi una copia de archivo es una foto valida. No hace falta la API de backup
 * en caliente de SQLite para esto.
 */
export class BackupFileService {
  constructor(
    private readonly databaseFile: string,
    private readonly backupsDir: string,
  ) {}

  async createSnapshot(prisma: PrismaTransactionClient, now: Date): Promise<BackupSnapshot> {
    await prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');

    ensureDir(this.backupsDir);
    const stamp = now.toISOString().replace(/[:.]/g, '-');
    const target = join(this.backupsDir, `backup-${stamp}.db`);
    copyFileSync(this.databaseFile, target);

    return {
      path: target,
      sizeBytes: statSync(target).size,
      checksum: sha256File(target),
      integrityOk: verifyFileIntegrity(target),
    };
  }
}
