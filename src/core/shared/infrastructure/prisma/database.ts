import { dirname } from 'node:path';
import SqliteDatabase from 'better-sqlite3';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { InfrastructureError } from '../../kernel/errors.js';
import type { Logger } from '../../kernel/logger.js';
import { ensureDir } from '../fs/atomic-file.js';
import { PrismaClient } from './generated/client.js';
import { PrismaContext } from './prisma-context.js';
import { MIGRATIONS } from './migrations.generated.js';
import { MigrationRunner, type MigrationResult } from './migration-runner.js';
import {
  applyPragmas,
  checkIntegrity,
  sessionPragmas,
  type SqliteTuning,
} from './sqlite-pragmas.js';

export interface DatabaseOptions {
  readonly databaseFile: string;
  readonly backupsDir: string;
  readonly tuning: SqliteTuning;
  readonly logger: Logger;
}

export interface DatabaseBootReport {
  readonly integrityOk: boolean;
  readonly migrations: MigrationResult;
  readonly bootMs: number;
}

/**
 * Fachada de persistencia (ADR-020).
 *
 * Una sola conexion viva de escritura: la de Prisma. La conexion directa de
 * better-sqlite3 se usa unicamente para arrancar (PRAGMAs persistentes,
 * integridad, migraciones) y se cierra antes de que Prisma abra la suya.
 * Dos conexiones vivas significarian dos ambitos de transaccion, y una venta
 * partida en dos commits no es una venta: es un bug contable.
 */
export class Database {
  /** Todo repositorio resuelve su cliente por aca: respeta la transaccion en curso. */
  readonly context: PrismaContext;

  private constructor(
    readonly prisma: PrismaClient,
    readonly report: DatabaseBootReport,
    private readonly logger: Logger,
  ) {
    this.context = new PrismaContext(prisma);
  }

  static async open(options: DatabaseOptions): Promise<Database> {
    const startedAt = Date.now();
    const { databaseFile, backupsDir, tuning, logger } = options;

    ensureDir(dirname(databaseFile));

    const bootReport = Database.bootstrapSchema(options);
    const prisma = await Database.connectPrisma(databaseFile, tuning);

    const report: DatabaseBootReport = { ...bootReport, bootMs: Date.now() - startedAt };
    logger.info('Base de datos lista', {
      file: databaseFile,
      backupsDir,
      migrationsApplied: report.migrations.applied.length,
      bootMs: report.bootMs,
    });

    return new Database(prisma, report, logger);
  }

  /** Fase 1: conexion efimera para PRAGMAs persistentes, integridad y migraciones. */
  private static bootstrapSchema(options: DatabaseOptions): Omit<DatabaseBootReport, 'bootMs'> {
    const { databaseFile, backupsDir, tuning, logger } = options;
    const raw = new SqliteDatabase(databaseFile);

    try {
      applyPragmas(raw, tuning);

      const integrity = checkIntegrity(raw);
      if (!integrity.ok) {
        throw new InfrastructureError(
          'DB_CORRUPTED',
          'La base de datos esta danada. Restaure el ultimo backup.',
          { issues: integrity.issues },
        );
      }

      const migrations = new MigrationRunner(raw, MIGRATIONS, logger).run({
        backupDir: backupsDir,
        databaseFile,
      });

      return { integrityOk: true, migrations };
    } finally {
      raw.close();
    }
  }

  /** Fase 2: la conexion definitiva. Los PRAGMAs de sesion se repiten aca. */
  private static async connectPrisma(
    databaseFile: string,
    tuning: SqliteTuning,
  ): Promise<PrismaClient> {
    const adapter = new PrismaBetterSqlite3({ url: `file:${databaseFile}` });
    const prisma = new PrismaClient({ adapter });

    for (const pragma of sessionPragmas(tuning)) {
      await prisma.$executeRawUnsafe(`PRAGMA ${pragma};`);
    }
    return prisma;
  }

  /** Apagado ordenado: sin esto quedan paginas en el WAL y el arranque tarda mas. */
  async close(): Promise<void> {
    try {
      await this.prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch (error) {
      this.logger.warn('No se pudo hacer checkpoint del WAL al cerrar', {
        error: String(error),
      });
    }
    await this.prisma.$disconnect();
    this.logger.info('Base de datos cerrada');
  }
}
