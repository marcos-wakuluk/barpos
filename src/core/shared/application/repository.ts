/**
 * Tipos compartidos por los puertos de repositorio.
 *
 * A proposito NO existe un `BaseRepository<T>` con CRUD generico: seria un
 * puerto que promete `findAll()` y `delete()` sobre agregados donde esas
 * operaciones no deben existir (una venta no se borra jamas, ADR-006). Cada
 * agregado declara su propio puerto con las operaciones que sus casos de uso
 * necesitan, ni una mas. Lo que si se comparte es lo de abajo.
 */

export interface Page<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export interface Pagination {
  readonly offset: number;
  readonly limit: number;
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

export const normalizePagination = (input?: Partial<Pagination>): Pagination => ({
  offset: Math.max(0, Math.trunc(input?.offset ?? 0)),
  limit: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(input?.limit ?? DEFAULT_PAGE_SIZE))),
});

export const emptyPage = <T>(pagination: Pagination): Page<T> => ({
  items: [],
  total: 0,
  offset: pagination.offset,
  limit: pagination.limit,
});
