/**
 * Embebe las migraciones SQL en un modulo TypeScript.
 *
 * Motivo: el binario empaquetado no puede leer `prisma/migrations` desde el
 * filesystem (queda dentro del app.asar, que no es un filesystem real). Embeber
 * el SQL elimina toda resolucion de rutas en runtime y hace el arranque
 * determinista. Se ejecuta despues de cada `prisma migrate dev`.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const MIGRATIONS_DIR = join(ROOT, 'prisma', 'migrations');
const OUTPUT = join(
  ROOT,
  'src',
  'core',
  'shared',
  'infrastructure',
  'prisma',
  'migrations.generated.ts',
);

const readMigrations = (): { name: string; sql: string; checksum: string }[] =>
  readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const sql = readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8');
      return { name, sql, checksum: createHash('sha256').update(sql, 'utf8').digest('hex') };
    });

const render = (migrations: ReturnType<typeof readMigrations>): string => {
  const entries = migrations
    .map(
      (m) => `  {
    name: ${JSON.stringify(m.name)},
    checksum: ${JSON.stringify(m.checksum)},
    sql: ${JSON.stringify(m.sql)},
  },`,
    )
    .join('\n');

  return `// GENERADO AUTOMATICAMENTE por scripts/embed-migrations.ts. No editar a mano.
// Regenerar con: npm run db:embed
import type { EmbeddedMigration } from './migration-runner.js';

export const MIGRATIONS: readonly EmbeddedMigration[] = [
${entries}
];
`;
};

const migrations = readMigrations();
writeFileSync(OUTPUT, render(migrations), 'utf8');
console.log(`[embed-migrations] ${migrations.length} migracion(es) embebida(s) en ${OUTPUT}`);
for (const m of migrations) {
  console.log(`  - ${m.name} (${m.checksum.slice(0, 12)}...)`);
}
