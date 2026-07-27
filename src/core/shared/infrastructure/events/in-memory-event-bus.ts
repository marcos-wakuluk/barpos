import type { DomainEvent } from '../../domain/domain-event.js';
import type { EventBus, EventHandler } from '../../kernel/events/event-bus.js';
import type { Logger } from '../../kernel/logger.js';

/**
 * Bus en memoria, dentro del proceso main.
 *
 * No hace falta nada mas: hay un unico proceso y la durabilidad ya la garantiza
 * el outbox, que se escribe dentro de la transaccion. Meter una cola real aca
 * seria infraestructura sin problema que resolver.
 */
export class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Set<EventHandler>>();

  constructor(private readonly logger: Logger) {}

  subscribe(eventType: string, handler: EventHandler): () => void {
    const existing = this.handlers.get(eventType) ?? new Set<EventHandler>();
    existing.add(handler);
    this.handlers.set(eventType, existing);

    return () => {
      this.handlers.get(eventType)?.delete(handler);
    };
  }

  /**
   * Los handlers corren en paralelo y sus errores se capturan.
   * Un fallo al imprimir no puede propagarse hacia una venta ya confirmada.
   */
  async publish(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      const handlers = this.handlers.get(event.eventType);
      if (handlers === undefined || handlers.size === 0) {
        continue;
      }

      await Promise.all(
        [...handlers].map(async (handler) => {
          try {
            await handler(event);
          } catch (error) {
            this.logger.error('Handler de evento fallido', error, {
              eventType: event.eventType,
              aggregateId: event.aggregateId,
            });
          }
        }),
      );
    }
  }

  get subscriptionCount(): number {
    let total = 0;
    for (const set of this.handlers.values()) {
      total += set.size;
    }
    return total;
  }
}
