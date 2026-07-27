import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { InfrastructureError } from '../../../shared/kernel/errors.js';
import type { PinHasher } from '../domain/ports/pin-hasher.js';
import type { Pin } from '../domain/pin.vo.js';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

/** N=16384, r=8, p=1 -> ~16 MB y ~50 ms. Aceptable para un login tactil. */
const PARAMS = { N: 16_384, r: 8, p: 1 } as const;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const ALGORITHM = 'scrypt';
const VERSION = 'v1';

/**
 * Hashing de PIN con scrypt de `node:crypto` (ADR-007, revisado).
 *
 * Argon2id es mejor KDF en abstracto, pero implica otro modulo nativo que hay
 * que recompilar en cada version de Electron (riesgo R-04). Con un PIN de 4 a 6
 * digitos el espacio de busqueda ya es chico: la defensa efectiva es el bloqueo
 * progresivo del agregado User, no la dureza del KDF. Cambiar scrypt por Argon2
 * mas adelante no cuesta nada gracias a `needsRehash` y al puerto.
 *
 * Formato: v1$scrypt$N$r$p$saltBase64$hashBase64
 */
export class ScryptPinHasher implements PinHasher {
  async hash(pin: Pin): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const derived = await scryptAsync(pin.reveal(), salt, KEY_LENGTH, PARAMS);

    return [
      VERSION,
      ALGORITHM,
      PARAMS.N,
      PARAMS.r,
      PARAMS.p,
      salt.toString('base64'),
      derived.toString('base64'),
    ].join('$');
  }

  async verify(pin: Pin, hash: string): Promise<boolean> {
    const parsed = parse(hash);
    if (parsed === null) {
      return false;
    }

    const derived = await scryptAsync(pin.reveal(), parsed.salt, parsed.expected.length, {
      N: parsed.N,
      r: parsed.r,
      p: parsed.p,
    });

    // Comparacion en tiempo constante: una comparacion normal filtra informacion
    // por el tiempo que tarda en encontrar la primera diferencia.
    return derived.length === parsed.expected.length && timingSafeEqual(derived, parsed.expected);
  }

  needsRehash(hash: string): boolean {
    const parsed = parse(hash);
    if (parsed === null) {
      return true;
    }
    return parsed.N !== PARAMS.N || parsed.r !== PARAMS.r || parsed.p !== PARAMS.p;
  }
}

interface ParsedHash {
  readonly N: number;
  readonly r: number;
  readonly p: number;
  readonly salt: Buffer;
  readonly expected: Buffer;
}

const parse = (hash: string): ParsedHash | null => {
  const parts = hash.split('$');
  if (parts.length !== 7) {
    return null;
  }
  const [version, algorithm, n, r, p, salt, expected] = parts;
  if (version !== VERSION || algorithm !== ALGORITHM) {
    return null;
  }

  const parsed = {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    salt: Buffer.from(salt ?? '', 'base64'),
    expected: Buffer.from(expected ?? '', 'base64'),
  };

  const valid =
    Number.isInteger(parsed.N) &&
    Number.isInteger(parsed.r) &&
    Number.isInteger(parsed.p) &&
    parsed.salt.length > 0 &&
    parsed.expected.length > 0;

  return valid ? parsed : null;
};

/** Falla temprano si el entorno no tiene scrypt disponible. */
export const assertScryptAvailable = (): void => {
  if (typeof scrypt !== 'function') {
    throw new InfrastructureError(
      'CRYPTO_UNAVAILABLE',
      'scrypt no esta disponible en este runtime',
    );
  }
};
