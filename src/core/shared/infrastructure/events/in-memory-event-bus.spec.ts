import { describe, expect, it, vi } from 'vitest';
import type { DomainEvent } from '../../domain/domain-event.js';
import { NoopLogger } from '../../kernel/logger.js';
import { InMemoryEventBus } from './in-memory-event-bus.js';

const event = (type: string): DomainEvent => ({
  eventType: type,
  aggregateType: 'Sale',
  aggregateId: 's1',
  occurredAt: new Date(0),
  payload: {},
});

describe('InMemoryEventBus', () => {
  it('entrega el evento a sus suscriptores', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    const handler = vi.fn();
    bus.subscribe('SaleRegistered', handler);

    await bus.publish([event('SaleRegistered')]);

    expect(handler).toHaveBeenCalledOnce();
  });

  it('no entrega eventos de otro tipo', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    const handler = vi.fn();
    bus.subscribe('SaleVoided', handler);

    await bus.publish([event('SaleRegistered')]);

    expect(handler).not.toHaveBeenCalled();
  });

  it('un handler que falla no afecta al resto ni al publicador', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    const roto = vi.fn(() => {
      throw new Error('la impresora se trabo');
    });
    const sano = vi.fn();
    bus.subscribe('SaleRegistered', roto);
    bus.subscribe('SaleRegistered', sano);

    await expect(bus.publish([event('SaleRegistered')])).resolves.toBeUndefined();
    expect(roto).toHaveBeenCalledOnce();
    expect(sano).toHaveBeenCalledOnce();
  });

  it('una promesa rechazada tampoco se propaga', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    bus.subscribe('SaleRegistered', () => Promise.reject(new Error('timeout')));

    await expect(bus.publish([event('SaleRegistered')])).resolves.toBeUndefined();
  });

  it('permite desuscribirse', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    const handler = vi.fn();
    const unsubscribe = bus.subscribe('SaleRegistered', handler);

    unsubscribe();
    await bus.publish([event('SaleRegistered')]);

    expect(handler).not.toHaveBeenCalled();
    expect(bus.subscriptionCount).toBe(0);
  });

  it('publicar sin suscriptores no falla', async () => {
    const bus = new InMemoryEventBus(new NoopLogger());
    await expect(bus.publish([event('Nadie')])).resolves.toBeUndefined();
  });
});
