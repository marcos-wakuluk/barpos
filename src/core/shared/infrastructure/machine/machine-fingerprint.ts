import { createHash } from 'node:crypto';
import { arch, cpus, hostname, platform, totalmem } from 'node:os';

/**
 * Huella de hardware estable, en formato legible por telefono.
 *
 * Version provisional: alcanza para identificar el puesto en la base. El sistema
 * de licencias (doc 05) la reemplaza por una version ponderada, capaz de tolerar
 * el cambio de un disco sin invalidar la instalacion.
 */
export const computeMachineFingerprint = (pepper = 'barpos'): string => {
  const factors = [
    hostname(),
    platform(),
    arch(),
    cpus()[0]?.model ?? 'unknown-cpu',
    String(cpus().length),
    String(Math.round(totalmem() / 1_073_741_824)),
    pepper,
  ];

  const digest = createHash('sha256').update(factors.join('|'), 'utf8').digest('hex');
  return (
    digest
      .slice(0, 20)
      .toUpperCase()
      .match(/.{1,4}/g) ?? []
  ).join('-');
};
