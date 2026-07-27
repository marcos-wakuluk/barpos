import type { DomainEvent } from '../../domain/domain-event.js';

export type EventHandler<T extends DomainEvent = DomainEvent> = (event: T) => void | Promise<void>;

/**
 * Puerto del bus de eventos de dominio.
 *
 * Existe por una razon concreta y no por moda arquitectonica: la venta no puede
 * depender de la impresora. `RegisterSale` publica `SaleRegistered` y termina;
 * quien imprime, quien actualiza los totales del turno y quien audita se suscriben
 * por separado. Si la impresora falla, la venta ya esta hecha.
 *
 * Contrato innegociable: **un handler que falla nunca afecta al publicador.**
 */
export interface EventBus {
  subscribe(eventType: string, handler: EventHandler): () => void;
  publish(events: readonly DomainEvent[]): Promise<void>;
}
