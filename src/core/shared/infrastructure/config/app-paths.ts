import { join } from 'node:path';
import { ensureDir } from '../fs/atomic-file.js';

/**
 * Rutas de datos del usuario.
 *
 * El core no puede preguntarle a Electron donde vive userData (romperia la regla
 * de dependencia), asi que recibe el directorio base ya resuelto. El proceso main
 * es el unico que conoce `app.getPath('userData')`.
 */
export interface AppPaths {
  readonly dataDir: string;
  readonly configFile: string;
  readonly databaseFile: string;
  readonly logsDir: string;
  readonly backupsDir: string;
  readonly mediaDir: string;
  readonly licenseFile: string;
}

export const createAppPaths = (baseDir: string): AppPaths => ({
  dataDir: baseDir,
  configFile: join(baseDir, 'config.json'),
  databaseFile: join(baseDir, 'data', 'barpos.db'),
  logsDir: join(baseDir, 'logs'),
  backupsDir: join(baseDir, 'backups'),
  mediaDir: join(baseDir, 'media'),
  licenseFile: join(baseDir, 'license.dat'),
});

/** Crea el arbol de directorios. Idempotente. */
export const ensureAppDirectories = (paths: AppPaths): void => {
  ensureDir(paths.dataDir);
  ensureDir(join(paths.dataDir, 'data'));
  ensureDir(paths.logsDir);
  ensureDir(paths.backupsDir);
  ensureDir(paths.mediaDir);
};
