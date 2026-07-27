import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import SqliteDatabase from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InfrastructureError } from '../../kernel/errors.js';
import { NoopLogger } from '../../kernel/logger.js';
import { MigrationRunner, sha256, type EmbeddedMigration } from './migration-runner.js';
import { applyPragmas, checkIntegrity } from './sqlite-pragmas.js';

const migration = (name: string, sql: string): EmbeddedMigration => ({
  name,
  sql,
  checksum: sha256(sql),
});

const M1 = migration('001_init', 'CREATE TABLE productos (id TEXT PRIMARY KEY, nombre TEXT);');
const M2 = migration('002_precio', 'ALTER TABLE productos ADD COLUMN precio_cents INTEGER;');

const TUNING = { busyTimeoutMs: 5000, cacheSizeMb: 16 };

describe('MigrationRunner', () => {
  let dir: string;
  let dbFile: string;
  let db: SqliteDatabase.Database;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-mig-'));
    dbFile = join(dir, 'test.db');
    db = new SqliteDatabase(dbFile);
    applyPragmas(db, TUNING);
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const run = (
    migrations: readonly EmbeddedMigration[],
    backupDir?: string,
  ): ReturnType<MigrationRunner['run']> =>
    new MigrationRunner(db, migrations, new NoopLogger()).run(
      backupDir === undefined ? {} : { backupDir, databaseFile: dbFile },
    );

  it('aplica las migraciones pendientes en orden', () => {
    const result = run([M1, M2]);

    expect(result.applied).toEqual(['001_init', '002_precio']);
    const columns = db.pragma('table_info(productos)') as { name: string }[];
    expect(columns.map((c) => c.name)).toEqual(['id', 'nombre', 'precio_cents']);
  });

  it('es idempotente: no reaplica lo ya aplicado', () => {
    run([M1, M2]);
    const second = run([M1, M2]);

    expect(second.applied).toEqual([]);
    expect(second.alreadyApplied).toBe(2);
  });

  it('aplica solo lo nuevo cuando se agrega una migracion', () => {
    run([M1]);
    expect(run([M1, M2]).applied).toEqual(['002_precio']);
  });

  it('rechaza una migracion ya aplicada que fue modificada', () => {
    run([M1]);
    const tampered: EmbeddedMigration = { ...M1, sql: 'SELECT 1;', checksum: sha256('SELECT 1;') };

    expect(() => run([tampered])).toThrow(InfrastructureError);
    expect(() => run([tampered])).toThrow(/modificada/);
  });

  it('revierte por completo una migracion que falla a mitad de camino', () => {
    const broken = migration(
      '002_rota',
      'CREATE TABLE buena (id TEXT); CREATE TABLE ERROR SINTAXIS(;',
    );

    expect(() => run([M1, broken])).toThrow(InfrastructureError);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='buena'")
      .all();
    expect(tables).toHaveLength(0);

    const applied = db.prepare('SELECT name FROM _barpos_migrations').all() as { name: string }[];
    expect(applied.map((r) => r.name)).toEqual(['001_init']);
  });

  it('no hace backup de una base recien creada', () => {
    const backupDir = join(dir, 'backups');
    expect(run([M1], backupDir).backupPath).toBeNull();
  });

  it('hace backup antes de migrar una base que ya tiene datos', () => {
    const backupDir = join(dir, 'backups');
    run([M1], backupDir);
    db.prepare("INSERT INTO productos (id, nombre) VALUES ('1', 'Fernet')").run();

    const result = run([M1, M2], backupDir);

    expect(result.backupPath).not.toBeNull();
    expect(readdirSync(backupDir)).toHaveLength(1);

    // El backup tiene que ser una base valida y contener los datos previos.
    const restored = new SqliteDatabase(result.backupPath ?? '');
    const rows = restored.prepare('SELECT nombre FROM productos').all() as { nombre: string }[];
    restored.close();
    expect(rows).toEqual([{ nombre: 'Fernet' }]);
  });

  it('registra checksum y duracion de cada migracion', () => {
    run([M1]);
    const row = db
      .prepare('SELECT checksum, duration_ms FROM _barpos_migrations WHERE name = ?')
      .get('001_init') as { checksum: string; duration_ms: number };

    expect(row.checksum).toBe(M1.checksum);
    expect(row.duration_ms).toBeGreaterThanOrEqual(0);
  });
});

describe('PRAGMAs de produccion', () => {
  let dir: string;
  let db: SqliteDatabase.Database;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-pragma-'));
    db = new SqliteDatabase(join(dir, 'p.db'));
    applyPragmas(db, TUNING);
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('activa WAL: lecturas concurrentes con escrituras', () => {
    const [mode] = db.pragma('journal_mode') as { journal_mode: string }[];
    expect(mode?.journal_mode).toBe('wal');
  });

  it('activa claves foraneas: SQLite las trae apagadas por defecto', () => {
    const [fk] = db.pragma('foreign_keys') as { foreign_keys: number }[];
    expect(fk?.foreign_keys).toBe(1);
  });

  it('configura el timeout de bloqueo', () => {
    const [timeout] = db.pragma('busy_timeout') as { timeout: number }[];
    expect(timeout?.timeout).toBe(5000);
  });

  it('reporta integridad en una base sana', () => {
    expect(checkIntegrity(db)).toEqual({ ok: true, issues: [] });
  });
});
