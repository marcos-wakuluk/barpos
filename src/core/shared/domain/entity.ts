/**
 * Base de entidad: identidad por id, no por valor.
 *
 * Dos productos con el mismo nombre y precio son productos distintos si tienen
 * ids distintos. Es la diferencia entre una entidad y un value object, y tenerla
 * explicita evita comparaciones estructurales accidentales.
 */
export abstract class Entity<TId extends string> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId> | null | undefined): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    return this.constructor === other.constructor && this.id === other.id;
  }
}
