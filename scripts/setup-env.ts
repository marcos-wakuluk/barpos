/** Crea el .env local a partir del ejemplo si todavia no existe. Idempotente. */
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const target = join(root, '.env');

if (existsSync(target)) {
  console.log('[setup-env] .env ya existe, no se toca');
} else {
  copyFileSync(join(root, '.env.example'), target);
  console.log('[setup-env] .env creado desde .env.example');
}
