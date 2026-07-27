import { app } from 'electron';
import {
  createAppPaths,
  ensureAppDirectories,
  type AppPaths,
} from '@core/shared/infrastructure/config/app-paths.js';
import { ConfigStore } from '@core/shared/infrastructure/config/config-store.js';
import { FileLogger } from '@core/shared/infrastructure/logging/file-logger.js';
import { Database } from '@core/shared/infrastructure/prisma/database.js';
import { SystemClock, type Clock } from '@core/shared/kernel/clock.js';
import { UuidV7Generator, type IdGenerator } from '@core/shared/kernel/id.js';
import { createDomainContainer, type DomainContainer } from './container.js';

export interface AppContext {
  readonly paths: AppPaths;
  readonly config: ConfigStore;
  readonly logger: FileLogger;
  readonly database: Database;
  readonly ids: IdGenerator;
  readonly clock: Clock;
  readonly domain: DomainContainer;
  readonly startedAt: Date;
}

const resolveBaseDir = (): string => {
  const override = process.env.BARPOS_DATA_DIR;
  return override !== undefined && override.trim() !== '' ? override : app.getPath('userData');
};

/**
 * Composition root: el unico lugar del sistema donde se instancian dependencias
 * concretas. Todo lo demas recibe interfaces. Cambiar una implementacion
 * (el logger, la base, el reloj) se hace aca y en ningun otro lado.
 */
export const createAppContext = async (): Promise<AppContext> => {
  const startedAt = new Date();
  const paths = createAppPaths(resolveBaseDir());
  ensureAppDirectories(paths);

  // La config define como se loguea, pero el logger sirve para reportar una
  // config rota. Se rompe el ciclo leyendo una vez en silencio y releyendo
  // despues con el logger definitivo. Cuesta menos de un milisegundo, una vez.
  const bootConfig = new ConfigStore(paths.configFile).get();

  const logger = new FileLogger({
    dir: paths.logsDir,
    level:
      (process.env.BARPOS_LOG_LEVEL as typeof bootConfig.logging.level | undefined) ??
      bootConfig.logging.level,
    maxFileSizeMb: bootConfig.logging.maxFileSizeMb,
    retentionDays: bootConfig.logging.retentionDays,
    console: bootConfig.logging.console || !app.isPackaged,
  });

  const config = new ConfigStore(paths.configFile, logger);
  logger.info('Arrancando BarPOS', {
    version: app.getVersion(),
    packaged: app.isPackaged,
    dataDir: paths.dataDir,
  });

  const database = await Database.open({
    databaseFile: paths.databaseFile,
    backupsDir: paths.backupsDir,
    tuning: config.get().database,
    logger,
  });

  const ids = new UuidV7Generator();

  return {
    paths,
    config,
    logger,
    database,
    ids,
    clock: new SystemClock(),
    domain: createDomainContainer(database, ids, logger),
    startedAt,
  };
};

/** Apagado ordenado. Sin esto quedan paginas en el WAL y el proximo arranque tarda mas. */
export const disposeAppContext = async (context: AppContext): Promise<void> => {
  await context.database.close();
  context.logger.info('BarPOS finalizado');
  context.logger.close();
};
