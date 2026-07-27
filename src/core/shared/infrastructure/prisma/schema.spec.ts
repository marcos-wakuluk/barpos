import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import SqliteDatabase from 'better-sqlite3';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NoopLogger } from '../../kernel/logger.js';
import { MigrationRunner } from './migration-runner.js';
import { MIGRATIONS } from './migrations.generated.js';
import { applyPragmas, checkIntegrity } from './sqlite-pragmas.js';

/**
 * Verificacion del esquema real contra SQLite.
 *
 * Aplica las migraciones embebidas tal como lo hace la app al arrancar y
 * comprueba que el resultado es el modelo de docs/03-modelo-de-datos.md.
 * Es la red que sostiene la migracion inicial, que se escribio sin el CLI de
 * Prisma (ver prisma/migrations/README.md).
 */

let dir: string;
let db: SqliteDatabase.Database;

const EXPECTED_TABLES = [
  'audit_logs',
  'backup_records',
  'cash_movements',
  'cash_sessions',
  'categories',
  'devices',
  'license_state',
  'outbox_events',
  'payments',
  'price_changes',
  'price_list_items',
  'price_lists',
  'print_jobs',
  'products',
  'roles',
  'sale_lines',
  'sales',
  'settings',
  'sites',
  'ticket_templates',
  'users',
];

const columnsOf = (table: string): { name: string; type: string; notnull: number }[] =>
  db.pragma(`table_info(${table})`) as { name: string; type: string; notnull: number }[];

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'barpos-schema-'));
  db = new SqliteDatabase(join(dir, 'schema.db'));
  applyPragmas(db, { busyTimeoutMs: 5000, cacheSizeMb: 16 });
  new MigrationRunner(db, MIGRATIONS, new NoopLogger()).run();
});

afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('Esquema inicial', () => {
  it('crea exactamente las tablas del modelo', () => {
    const rows = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as { name: string }[];
    const tables = rows.map((r) => r.name).filter((n) => n !== '_barpos_migrations');

    expect(tables).toEqual(EXPECTED_TABLES);
  });

  it('la base queda integra despues de migrar', () => {
    expect(checkIntegrity(db).ok).toBe(true);
  });

  it('ningun importe es de punto flotante (ADR-005)', () => {
    const offenders: string[] = [];
    for (const table of EXPECTED_TABLES) {
      for (const column of columnsOf(table)) {
        const isFloat = column.type === 'REAL';
        const isMoneyNotInteger = /cents$/i.test(column.name) && column.type !== 'INTEGER';
        if (isFloat || isMoneyNotInteger) {
          offenders.push(`${table}.${column.name}:${column.type}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('la venta tiene las columnas que exige el camino critico', () => {
    const names = columnsOf('sales').map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'id',
        'siteId',
        'deviceId',
        'sessionId',
        'saleNumber',
        'businessDate',
        'totalCents',
        'clientRequestId',
        'voidsSaleId',
        'occurredAt',
      ]),
    );
  });

  it('la linea de venta guarda snapshots del producto', () => {
    const names = columnsOf('sale_lines').map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(['productName', 'categoryName', 'unitCents']));
  });

  it('crea los indices que sirven los reportes', () => {
    const rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];
    const indexes = new Set(rows.map((r) => r.name));

    expect(indexes).toContain('sales_siteId_businessDate_status_idx');
    expect(indexes).toContain('sales_sessionId_occurredAt_idx');
    expect(indexes).toContain('sale_lines_productId_idx');
    expect(indexes).toContain('products_siteId_isActive_categoryId_sortOrder_idx');
    expect(indexes).toContain('print_jobs_status_createdAt_idx');
    expect(indexes).toContain('outbox_events_syncedAt_occurredAt_idx');
  });

  it('la idempotencia de venta esta garantizada por la base, no por la aplicacion', () => {
    const rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='sales'")
      .all() as { name: string }[];
    expect(rows.map((r) => r.name)).toContain('sales_clientRequestId_key');
  });

  it('las claves foraneas se aplican de verdad', () => {
    expect(() =>
      db
        .prepare(
          "INSERT INTO devices (id, siteId, name, kind, machineId) VALUES ('d1','no-existe','X','BAR','m1')",
        )
        .run(),
    ).toThrow(/FOREIGN KEY/i);
  });

  it('acepta un alta valida en cascada', () => {
    db.prepare(
      "INSERT INTO sites (id, name, updatedAt) VALUES ('s1','Boliche X',datetime('now'))",
    ).run();
    db.prepare(
      "INSERT INTO devices (id, siteId, name, kind, machineId) VALUES ('d1','s1','Barra 1','BAR','m1')",
    ).run();

    const row = db.prepare('SELECT name FROM devices WHERE id = ?').get('d1') as { name: string };
    expect(row.name).toBe('Barra 1');
  });

  it('rechaza dos dispositivos con el mismo machineId', () => {
    expect(() =>
      db
        .prepare(
          "INSERT INTO devices (id, siteId, name, kind, machineId) VALUES ('d2','s1','Barra 2','BAR','m1')",
        )
        .run(),
    ).toThrow(/UNIQUE/i);
  });
});
