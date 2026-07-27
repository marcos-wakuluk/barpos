import { describe, expect, it } from 'vitest';
import { AggregateRoot, type DomainEvent } from './domain-event.js';

class Dummy extends AggregateRoot {
  constructor() {
    super('id-1');
  }

  emit(type: string): void {
    this.record({
      eventType: type,
      aggregateType: 'Dummy',
      aggregateId: this.id,
      occurredAt: new Date(0),
      payload: {},
    } satisfies DomainEvent);
  }
}

describe('AggregateRoot', () => {
  it('acumula eventos y los vacia al drenarlos', () => {
    const d = new Dummy();
    d.emit('A');
    d.emit('B');

    expect(d.hasPendingEvents).toBe(true);
    expect(d.pullEvents().map((e: DomainEvent) => e.eventType)).toEqual(['A', 'B']);
    expect(d.pullEvents()).toHaveLength(0);
    expect(d.hasPendingEvents).toBe(false);
  });

  it('la identidad viene de Entity', () => {
    expect(new Dummy().equals(new Dummy())).toBe(true);
  });
});
