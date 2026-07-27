import { Entity } from './entity.js';

export interface DomainEvent<TPayload = unknown> {
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
  readonly payload: TPayload;
}

/**
 * Base de agregado. Acumula eventos que la capa de aplicacion vuelca al outbox
 * dentro de la misma transaccion que persiste el agregado (arquitectura, seccion 6),
 * y recien despues del commit los publica en el bus para los efectos secundarios.
 *
 * El agregado no publica nada por su cuenta: si lo hiciera, un rollback dejaria
 * eventos emitidos por hechos que nunca ocurrieron.
 */
export abstract class AggregateRoot<TId extends string = string> extends Entity<TId> {
  private readonly events: DomainEvent[] = [];

  protected record(event: DomainEvent): void {
    this.events.push(event);
  }

  pullEvents(): readonly DomainEvent[] {
    const drained = [...this.events];
    this.events.length = 0;
    return drained;
  }

  get hasPendingEvents(): boolean {
    return this.events.length > 0;
  }
}
