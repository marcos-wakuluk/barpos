import type { DomainEvent } from '../domain/domain-event.js';

/**
 * Puerto del outbox.
 *
 * Los eventos se escriben en la MISMA transaccion que el agregado. Sin eso,
 * existirian dos verdades posibles: una venta guardada sin su evento, o un evento
 * emitido por una venta que se revirtio. Con outbox, o pasan las dos cosas o no
 * pasa ninguna.
 */
export interface OutboxRepository {
  append(events: readonly DomainEvent[]): Promise<void>;
}
