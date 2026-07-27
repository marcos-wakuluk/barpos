import { createHash } from 'node:crypto';
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import { InfrastructureError } from '../../kernel/errors.js';
import type { Logger } from '../../kernel/logger.js';
import { ensureDir } from '../fs/atomic-file.js';

export interface EmbeddedMigration {
  readonly name: string;
  readonly sql: string;
  readonly checksum: string;
}

export interface MigrationResult {
  readonly applied: readonly string[];
  readonly alreadyApplied: number;
  readonly backupPath: string | null;
}

const TABLE = '_barpos_migrations';

export const sha256 = (input: string): string =>
  createHash('sha256').update(input, 'utf8').digest('hex');

/**
 * Migrador propio (ADR-002).
 *
 * El CLI de Prisma no existe en la maquina del cliente, asi que las migraciones
 * viajan embebidas en el binario y se aplican aca. Reglas:
 *   1. Cada migracion corre dentro de una transaccion. O entra entera o no entra.
 *   2. Se guarda el checksum: editar una migracion ya aplicada es un error fatal.
 *   3. Si hay pendientes sobre una base con datos, primero se hace backup.
 */
export class MigrationRunner {
  constructor(
    private readonly db: Database.Database,
    private readonly migrations: readonly EmbeddedMigration[],
    private readonly logger: Logger,
  ) {}

  run(options: { backupDir?: string; databaseFile?: string } = {}): MigrationResult {
    this.ensureTable();

    const applied = this.appliedMigrations();
    this.verifyChecksums(applied);

    const pending = this.migrations.filter((m) => !applied.has(m.name));
    if (pending.length === 0) {
      this.logger.debug('Base al dia', { migrations: applied.size });
      return { applied: [], alreadyApplied: applied.size, backupPath: null };
    }

    const backupPath = this.backupIfNeeded(applied.size, options);
    this.logger.info('Aplicando migraciones', { pending: pending.map((m) => m.name), backupPath });

    for (const migration of pending) {
      this.apply(migration);
    }

    return {
      applied: pending.map((m) => m.name),
      alreadyApplied: applied.size,
      backupPath,
    };
  }

  private ensureTable(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ${TABLE} (
        name        TEXT PRIMARY KEY,
        checksum    TEXT NOT NULL,
        applied_at  TEXT NOT NULL,
        duration_ms INTEGER NOT NULL
      ) STRICT;
    `);
  }

  private appliedMigrations(): Map<string, string> {
    const rows = this.db.prepare(`SELECT name, checksum FROM ${TABLE}`).all() as {
      name: string;
      checksum: string;
    }[];
    return new Map(rows.map((r) => [r.name, r.checksum]));
  }

  /** Una migracion aplicada que cambio de contenido significa historial divergente. */
  private verifyChecksums(applied: ReadonlyMap<string, string>): void {
    for (const migration of this.migrations) {
      const previous = applied.get(migration.name);
      if (previous !== undefined && previous !== migration.checksum) {
        throw new InfrastructureError(
          'MIGRATION_CHECKSUM_MISMATCH',
          `La migracion ${migration.name} fue modificada despues de aplicarse`,
          { migration: migration.name, expected: previous, actual: migration.checksum },
        );
      }
    }
  }

  private backupIfNeeded(
    appliedCount: number,
    options: { backupDir?: string; databaseFile?: string },
  ): string | null {
    const { backupDir, databaseFile } = options;
    const isFreshDatabase = appliedCount === 0;

    if (isFreshDatabase || backupDir === undefined || databaseFile === undefined) {
      return null;
    }
    if (!existsSync(databaseFile)) {
      return null;
    }

    ensureDir(backupDir);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const target = join(backupDir, `pre-migration-${stamp}.db`);

    // Checkpoint previo: sin esto el backup puede quedar sin las paginas del WAL.
    this.db.pragma('wal_checkpoint(TRUNCATE)');
    copyFileSync(databaseFile, target);
    return target;
  }

  private apply(migration: EmbeddedMigration): void {
    const startedAt = Date.now();
    const insert = this.db.prepare(
      `INSERT INTO ${TABLE} (name, checksum, applied_at, duration_ms) VALUES (?, ?, ?, ?)`,
    );

    try {
      this.db.exec('BEGIN');
      this.db.exec(migration.sql);
      insert.run(
        migration.name,
        migration.checksum,
        new Date().toISOString(),
        Date.now() - startedAt,
      );
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw new InfrastructureError(
        'MIGRATION_FAILED',
        `Fallo la migracion ${migration.name}`,
        { migration: migration.name },
        { cause: error },
      );
    }

    this.logger.info('Migracion aplicada', {
      migration: migration.name,
      durationMs: Date.now() - startedAt,
    });
  }
}
