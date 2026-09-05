import { app } from 'electron';
import type { LanRole } from '@contracts/dto/app-config.dto.js';
import {
  createAppPaths,
  ensureAppDirectories,
} from '@core/shared/infrastructure/config/app-paths.js';
import { ConfigStore } from '@core/shared/infrastructure/config/config-store.js';

/** Mismo criterio que usan los tests E2E: una instalacion propia no compite por la base. */
export const resolveBaseDir = (): string => {
  const override = process.env.BARPOS_DATA_DIR;
  return override !== undefined && override.trim() !== '' ? override : app.getPath('userData');
};

/**
 * Lee el rol de red (docs/01-arquitectura, seccion 7) sin levantar Prisma.
 *
 * Hace falta saberlo ANTES de decidir si esta maquina abre una base local
 * (`STANDALONE`/`SERVER`) o no abre ninguna (`CLIENT`) — por eso vive
 * separado del resto del arranque, que recien ahi se ramifica.
 */
export const peekNetworkRole = (): LanRole => {
  const paths = createAppPaths(resolveBaseDir());
  ensureAppDirectories(paths);
  return new ConfigStore(paths.configFile).get().network.role;
};
