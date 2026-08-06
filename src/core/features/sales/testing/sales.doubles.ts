import type { Page, Pagination } from '../../../shared/application/repository.js';
import type { CashSessionId, SaleId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { SaleRepository } from '../domain/ports/sale.repository.js';
import type { Sale } from '../domain/sale.entity.js';

export class InMemorySaleRepository implements SaleRepository {
  readonly items = new Map<string, Sale>();
  insertCalls = 0;

  findById(id: SaleId): Promise<Sale | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findByClientRequestId(clientRequestId: string): Promise<Sale | null> {
    const found = [...this.items.values()].find((s) => s.clientRequestId === clientRequestId);
    return Promise.resolve(found ?? null);
  }

  nextSaleNumber(sessionId: CashSessionId): Promise<number> {
    const count = [...this.items.values()].filter((s) => s.identity.sessionId === sessionId).length;
    return Promise.resolve(count + 1);
  }

  listBySession(sessionId: CashSessionId, pagination: Pagination): Promise<Page<Sale>> {
    const items = [...this.items.values()].filter((s) => s.identity.sessionId === sessionId);
    return Promise.resolve({ items, total: items.length, ...pagination });
  }

  listByRange(_siteId: SiteId, _range: DateRange, pagination: Pagination): Promise<Page<Sale>> {
    const items = [...this.items.values()];
    return Promise.resolve({ items, total: items.length, ...pagination });
  }

  insert(sale: Sale): Promise<void> {
    this.insertCalls += 1;
    this.items.set(sale.id, sale);
    return Promise.resolve();
  }

  markVoided(id: SaleId): Promise<void> {
    void id;
    return Promise.resolve();
  }
}
