import type Database from 'better-sqlite3';

export interface SqliteTuning {
  readonly busyTimeoutMs: number;
  readonly cacheSizeMb: number;
}

/**
 * PRAGMAs de produccion (arquitectura, seccion 5.2).
 *
 * `journal_mode` se persiste en el archivo; el resto es por conexion y hay que
 * repetirlo en cada una. De ahi la separacion entre persistentes y de sesion.
 */
export const PERSISTENT_PRAGMAS = ['journal_mode = WAL', 'auto_vacuum = INCREMENTAL'] as const;

export const sessionPragmas = (tuning: SqliteTuning): readonly string[] => [
  'foreign_keys = ON',
  `busy_timeout = ${tuning.busyTimeoutMs.toString()}`,
  // Negativo = kibibytes. 64 MB por defecto.
  `cache_size = ${(-tuning.cacheSizeMb * 1024).toString()}`,
  'temp_store = MEMORY',
  'mmap_size = 268435456',
  'synchronous = NORMAL',
  'wal_autocheckpoint = 1000',
];

export const applyPragmas = (db: Database.Database, tuning: SqliteTuning): void => {
  for (const pragma of PERSISTENT_PRAGMAS) {
    db.pragma(pragma);
  }
  for (const pragma of sessionPragmas(tuning)) {
    db.pragma(pragma);
  }
};

export interface IntegrityReport {
  readonly ok: boolean;
  readonly issues: readonly string[];
}

/**
 * `integrity_check` completo al arrancar. En una base de POS de decenas de miles
 * de filas cuesta milisegundos, y detectar corrupcion tarde cuesta una noche entera.
 */
export const checkIntegrity = (db: Database.Database): IntegrityReport => {
  const rows = db.pragma('integrity_check') as { integrity_check: string }[];
  const issues = rows.map((r) => r.integrity_check).filter((r) => r !== 'ok');
  return { ok: issues.length === 0, issues };
};
