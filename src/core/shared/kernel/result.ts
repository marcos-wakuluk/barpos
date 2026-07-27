/**
 * Result<T, E>: errores esperados como valor, no como excepcion.
 *
 * Regla del proyecto: si un caso de uso puede fallar por una regla de negocio,
 * devuelve Err. `throw` queda reservado para lo verdaderamente excepcional
 * (bugs, infraestructura caida). Esto hace que el compilador obligue a
 * contemplar el error en el punto de uso.
 */

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

export const isOk = <T, E>(r: Result<T, E>): r is Ok<T> => r.ok;
export const isErr = <T, E>(r: Result<T, E>): r is Err<E> => !r.ok;

export const map = <T, U, E>(r: Result<T, E>, fn: (value: T) => U): Result<U, E> =>
  r.ok ? ok(fn(r.value)) : r;

export const mapErr = <T, E, F>(r: Result<T, E>, fn: (error: E) => F): Result<T, F> =>
  r.ok ? r : err(fn(r.error));

export const andThen = <T, U, E>(r: Result<T, E>, fn: (value: T) => Result<U, E>): Result<U, E> =>
  r.ok ? fn(r.value) : r;

export const unwrapOr = <T, E>(r: Result<T, E>, fallback: T): T => (r.ok ? r.value : fallback);

/** Colapsa una lista de Results en un Result de lista. Corta en el primer error. */
export const all = <T, E>(results: readonly Result<T, E>[]): Result<T[], E> => {
  const values: T[] = [];
  for (const r of results) {
    if (!r.ok) {
      return r;
    }
    values.push(r.value);
  }
  return ok(values);
};

/**
 * Escotilla para los bordes (IPC, tests). Lanza si el Result es Err.
 * Prohibida dentro del dominio y de los casos de uso.
 */
export const unwrap = <T, E>(r: Result<T, E>): T => {
  if (r.ok) {
    return r.value;
  }
  throw r.error instanceof Error ? r.error : new Error(String(r.error));
};
