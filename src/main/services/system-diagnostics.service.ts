import { statSync } from 'node:fs';
import { app } from 'electron';
import type { SystemDiagnostics } from '@contracts/dto/system.dto.js';
import type { AppContext } from '../bootstrap/app-context.js';

const safeSize = (file: string): number => {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
};

const environment = (): SystemDiagnostics['app']['environment'] => {
  const raw = process.env.NODE_ENV;
  return raw === 'production' || raw === 'test' ? raw : 'development';
};

/**
 * Estado del sistema de punta a punta.
 *
 * No es una pantalla de vanidad: es la que un tecnico mira primero cuando algo
 * anda mal en un cliente a 800 km, y es el criterio de salida del Sprint 0
 * hecho visible.
 */
export class SystemDiagnosticsService {
  constructor(private readonly context: AppContext) {}

  async collect(): Promise<SystemDiagnostics> {
    const { paths, config, database, startedAt } = this.context;
    const { report, prisma } = database;

    const [journalRows, fkRows, tableRows] = await Promise.all([
      prisma.$queryRawUnsafe<{ journal_mode: string }[]>('PRAGMA journal_mode;'),
      prisma.$queryRawUnsafe<{ foreign_keys: number }[]>('PRAGMA foreign_keys;'),
      prisma.$queryRawUnsafe<{ n: bigint | number }[]>(
        "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table';",
      ),
    ]);

    return {
      app: {
        name: app.getName(),
        version: app.getVersion(),
        electron: process.versions.electron,
        node: process.versions.node,
        chrome: process.versions.chrome,
        platform: process.platform,
        arch: process.arch,
        isPackaged: app.isPackaged,
        environment: environment(),
      },
      paths: {
        dataDir: paths.dataDir,
        databaseFile: paths.databaseFile,
        logsDir: paths.logsDir,
        backupsDir: paths.backupsDir,
      },
      database: {
        file: paths.databaseFile,
        sizeBytes: safeSize(paths.databaseFile),
        integrityOk: report.integrityOk,
        journalMode: journalRows[0]?.journal_mode ?? 'unknown',
        foreignKeys: (fkRows[0]?.foreign_keys ?? 0) === 1,
        tableCount: Number(tableRows[0]?.n ?? 0),
        migrationsApplied: [...report.migrations.applied],
        migrationsTotal: report.migrations.applied.length + report.migrations.alreadyApplied,
        bootMs: report.bootMs,
      },
      config: config.get(),
      uptimeMs: Math.max(0, Date.now() - startedAt.getTime()),
      startedAt: startedAt.toISOString(),
    };
  }
}
