import type { AuditEntry } from '../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../audit/domain/ports/audit.repository.js';
import type { Page } from '../../../shared/application/repository.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { CategoryId, ProductId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { Category } from '../domain/category.entity.js';
import type { Product } from '../domain/product.entity.js';
import type { CategoryRepository } from '../domain/ports/category.repository.js';
import type { ProductRepository } from '../domain/ports/product.repository.js';

/**
 * Dobles en memoria para los casos de uso de catalogo. Ver auth.doubles.ts:
 * mismo criterio, los repositorios reales se prueban contra SQLite.
 */

export interface PriceChangeRecord {
  readonly id: string;
  readonly productId: ProductId;
  readonly oldCents: number;
  readonly newCents: number;
  readonly changedBy: string;
  readonly changedAt: Date;
}

export class InMemoryCategoryRepository implements CategoryRepository {
  readonly items = new Map<string, Category>();
  saveCalls = 0;

  seed(...categories: readonly Category[]): this {
    for (const category of categories) {
      this.items.set(category.id, category);
    }
    return this;
  }

  findById(id: CategoryId): Promise<Category | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findByName(_siteId: SiteId, name: string): Promise<Category | null> {
    const found = [...this.items.values()].find((c) => c.name.toLowerCase() === name.toLowerCase());
    return Promise.resolve(found ?? null);
  }

  listSellable(): Promise<readonly Category[]> {
    return Promise.resolve([...this.items.values()].filter((c) => c.isSellable));
  }

  listAll(): Promise<readonly Category[]> {
    return Promise.resolve([...this.items.values()]);
  }

  countSellableProducts = (_id: CategoryId): Promise<number> => Promise.resolve(this.sellableCount);
  sellableCount = 0;

  nextSortOrder(): Promise<number> {
    return Promise.resolve(this.items.size);
  }

  save(category: Category): Promise<void> {
    this.saveCalls += 1;
    this.items.set(category.id, category);
    return Promise.resolve();
  }
}

export class InMemoryProductRepository implements ProductRepository {
  readonly items = new Map<string, Product>();
  readonly priceHistory: PriceChangeRecord[] = [];
  saveCalls = 0;

  seed(...products: readonly Product[]): this {
    for (const product of products) {
      this.items.set(product.id, product);
    }
    return this;
  }

  findById(id: ProductId): Promise<Product | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findBySku(_siteId: SiteId, sku: string): Promise<Product | null> {
    const found = [...this.items.values()].find((p) => p.sku === sku);
    return Promise.resolve(found ?? null);
  }

  listSellable(): Promise<readonly Product[]> {
    return Promise.resolve([...this.items.values()].filter((p) => p.isSellable));
  }

  listByCategory(categoryId: CategoryId): Promise<readonly Product[]> {
    return Promise.resolve([...this.items.values()].filter((p) => p.categoryId === categoryId));
  }

  listAll(): Promise<readonly Product[]> {
    return Promise.resolve([...this.items.values()]);
  }

  nextSortOrder(): Promise<number> {
    return Promise.resolve(this.items.size);
  }

  save(product: Product): Promise<void> {
    this.saveCalls += 1;
    this.items.set(product.id, product);
    return Promise.resolve();
  }

  recordPriceChange(input: {
    id: string;
    productId: ProductId;
    oldCents: number;
    newCents: number;
    changedBy: string;
    changedAt: Date;
  }): Promise<void> {
    this.priceHistory.push({ ...input });
    return Promise.resolve();
  }
}

export class InMemoryAuditRepository implements AuditRepository {
  readonly entries: AuditEntry[] = [];

  append(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
    return Promise.resolve();
  }

  list(): Promise<Page<AuditEntry>> {
    return Promise.resolve({
      items: this.entries,
      total: this.entries.length,
      offset: 0,
      limit: Math.max(1, this.entries.length),
    });
  }

  actions(): string[] {
    return this.entries.map((e) => e.action);
  }
}

/** UnitOfWork transparente: ejecuta sin transaccion real. */
export class PassthroughUnitOfWork implements UnitOfWork {
  runs = 0;

  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    return work();
  }
}
