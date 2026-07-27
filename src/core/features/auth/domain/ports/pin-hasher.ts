import type { Pin } from '../pin.vo.js';

/**
 * Puerto de hashing de PIN.
 *
 * El dominio no sabe que algoritmo hay detras, y por eso cambiarlo manana
 * (a Argon2id, por ejemplo) no toca ni una linea de dominio: alcanza con una
 * implementacion nueva y `needsRehash` devolviendo true para los hashes viejos.
 */
export interface PinHasher {
  hash(pin: Pin): Promise<string>;
  verify(pin: Pin, hash: string): Promise<boolean>;
  /** True si el hash quedo con parametros obsoletos y conviene regenerarlo al loguear. */
  needsRehash(hash: string): boolean;
}
