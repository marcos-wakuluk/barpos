import { randomInt } from 'node:crypto';
import { Pin } from '../auth/domain/pin.vo.js';

const MAX_ATTEMPTS = 50;

/**
 * PIN del administrador inicial. Aleatorio de 6 digitos por defecto.
 *
 * Deliberadamente NO se shippea un PIN fijo tipo "1234". Un producto que se vende
 * a cientos de clientes con la misma credencial de fabrica es una brecha
 * garantizada: al primero que la descubra le sirve para entrar en todos los demas.
 *
 * `fixedPin` es la unica excepcion, y a proposito solo la usa `main/bootstrap`
 * cuando la app corre sin empaquetar (`!app.isPackaged`) — comodidad de
 * desarrollo, nunca en un instalador real. Se valida igual con las reglas del
 * dominio: un PIN fijo invalido rompe la instalacion, no se acepta en silencio.
 *
 * Se usa `randomInt` (CSPRNG), no `Math.random`, para el camino por defecto.
 */
export const generateAdminPin = (fixedPin?: string): Pin => {
  if (fixedPin !== undefined) {
    return Pin.create(fixedPin, { requireStrong: true });
  }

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
