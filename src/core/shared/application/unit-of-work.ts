/**
 * Puerto de transaccion. Los casos de uso declaran "esto es atomico" sin saber
 * que motor hay debajo. La implementacion vive en infrastructure.
 *
 * Es asincronico porque hay una unica conexion de escritura, gobernada por
 * Prisma (ADR-020). Dos conexiones significarian dos ambitos de transaccion,
 * y una venta que se parte en dos commits no es una venta: es un bug contable.
 */
export interface UnitOfWork {
  /**
   * Ejecuta el trabajo dentro de una transaccion. Cualquier excepcion revierte.
   * @param durable Fuerza el commit a disco (PRAGMA synchronous=FULL).
   *                Solo para hechos que no se pueden perder: ventas y cierre de caja.
   */
  run<T>(work: () => Promise<T>, options?: { durable?: boolean }): Promise<T>;
}
