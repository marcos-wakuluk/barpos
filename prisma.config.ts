import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Configuracion del CLI de Prisma (solo desarrollo).
 *
 * En runtime la app abre la base con su propio adapter contra userData (ADR-002),
 * asi que esta URL solo la usan `migrate`, `generate` y `studio`. Tiene fallback
 * a proposito: un `npm install` recien clonado no deberia fallar por un .env que
 * todavia no existe.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? 'file:./dev.db' },
});
