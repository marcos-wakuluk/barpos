import type { OutboxRepository } from '../../application/outbox.port.js';
import type { DomainEvent } from '../../domain/domain-event.js';
import type { IdGenerator } from '../../kernel/id.js';
import type { PrismaContext } from './prisma-context.js';

export class PrismaOutboxRepository implements OutboxRepository {
  constructor(
    private readonly context: PrismaContext,
    private readonly ids: IdGenerator,
  ) {}

  async append(events: readonly DomainEvent[]): Promise<void> {
    if (events.length === 0) {
      return;
    }

    await this.context.client.outboxEvent.createMany({
      data: events.map((event) => ({
        id: this.ids.next(),
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: JSON.stringify(event.payload),
        occurredAt: event.occurredAt,
      })),
    });
  }
}
