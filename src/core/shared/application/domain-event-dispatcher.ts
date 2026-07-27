import type { AggregateRoot, DomainEvent } from '../domain/domain-event.js';
import type { EventBus } from '../kernel/events/event-bus.js';
import type { Logger } from '../kernel/logger.js';
import type { OutboxRepository } from './outbox.port.js';

/**
 * Reparte los eventos de dominio en dos tiempos.
 *
 *   1. `collect` + `persist`: dentro de la transaccion, al outbox. Durable.
 *   2. `publish`: despues del commit, al bus en memoria. Efectos secundarios.
 *
 * El orden importa. Publicar antes del commit haria que la impresora escupa un
 * ticket de una venta que despues se revierte.
 */
export class DomainEventDispatcher {
  constructor(
    private readonly outbox: OutboxRepository,
    private readonly bus: EventBus,
    private readonly logger: Logger,
  ) {}

  /** Vacia los eventos de los agregados. Llamar dentro de la transaccion. */
  collect(...aggregates: readonly AggregateRoot[]): readonly DomainEvent[] {
    return aggregates.flatMap((aggregate) => [...aggregate.pullEvents()]);
  }

  async persist(events: readonly DomainEvent[]): Promise<void> {
    if (events.length > 0) {
      await this.outbox.append(events);
    }
  }

  /** Llamar DESPUES del commit. Nunca lanza: los efectos no pueden tumbar la venta. */
  async publish(events: readonly DomainEvent[]): Promise<void> {
    if (events.length === 0) {
      return;
    }
    try {
      await this.bus.publish(events);
    } catch (error) {
      this.logger.error('Fallo la publicacion de eventos de dominio', error, {
        eventTypes: events.map((e) => e.eventType),
      });
    }
  }
}
