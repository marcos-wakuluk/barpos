import { computeMachineFingerprint } from '@core/shared/infrastructure/machine/machine-fingerprint.js';
import { writeFileAtomic } from '@core/shared/infrastructure/fs/atomic-file.js';
import type { SeedReport } from '@core/features/provisioning/seed-runner.js';
import { join } from 'node:path';
import type { AppContext } from './app-context.js';
import type { DomainContainer } from './container.js';

const FIRST_ACCESS_FILE = 'PRIMER-ACCESO.txt';

/**
 * Provisiona la instalacion en cada arranque. Idempotente y transaccional.
 *
 * Si crea el administrador, el PIN generado se escribe una unica vez en un
 * archivo de texto junto a los datos. Es el compromiso razonable: no hay UI
 * todavia, y mostrarlo solo por log obligaria al instalador a leer un JSON.
 */
export const provisionInstallation = async (
  context: AppContext,
  container: DomainContainer,
): Promise<SeedReport> => {
  const config = context.config.get();

  const report = await container.unitOfWork.run(() =>
    container.seedRunner.run({
      siteName: 'Mi Boliche',
      deviceName: config.device.name,
      machineId: computeMachineFingerprint(),
      timezone: config.locale.timezone,
      currency: config.locale.currency,
      now: context.clock.now(),
    }),
  );

  if (report.adminPin !== null) {
    writeFirstAccessFile(context, report);
  }

  return report;
};

const writeFirstAccessFile = (context: AppContext, report: SeedReport): void => {
  const path = join(context.paths.dataDir, FIRST_ACCESS_FILE);
  const contents = [
    'BarPOS - Primer acceso',
    '======================',
    '',
    `Usuario: ${report.adminUsername}`,
    `PIN:     ${report.adminPin ?? ''}`,
    '',
    'IMPORTANTE',
    '  1. Cambia este PIN la primera vez que entres.',
    '  2. Borra este archivo cuando lo hayas hecho.',
    '',
    `Generado: ${context.clock.now().toISOString()}`,
    '',
  ].join('\n');

  writeFileAtomic(path, contents);
  // El PIN nunca va al log: el logger redacta la clave, y aca ni se intenta.
  context.logger.warn('Se creo el administrador inicial', { credentialsFile: path });
};
