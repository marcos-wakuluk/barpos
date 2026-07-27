import { randomInt } from 'node:crypto';
import { Pin } from '../auth/domain/pin.vo.js';

const MAX_ATTEMPTS = 50;

/**
 * PIN aleatorio de 6 digitos para el administrador inicial.
 *
 * Deliberadamente NO se shippea un PIN fijo tipo "1234". Un producto que se vende
 * a cientos de clientes con la misma credencial de fabrica es una brecha
 * garantizada: al primero que la descubra le sirve para entrar en todos los demas.
 *
 * Se usa `randomInt` (CSPRNG), no `Math.random`.
 */
export const generateAdminPin = (): Pin => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const candidate = String(randomInt(0, 1_000_000)).padStart(6, '0');
    try {
      // Reusa las reglas del dominio: nada de repetidos ni secuencias.
      return Pin.create(candidate, { requireStrong: true });
    } catch {
      continue;
    }
  }
  // Estadisticamente inalcanzable: los PIN debiles son menos del 0,01% del espacio.
  throw new Error('No se pudo generar un PIN inicial valido');
};
