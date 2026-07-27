import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { CategoryRow } from '../../../shared/infrastructure/prisma/rows.js';
import type { CategoryId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { Category } from '../domain/category.entity.js';
import type { CategoryRepository } from '../domain/ports/category.repository.js';
import { fromCategory, toCategory } from './catalog.mappers.js';

export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: CategoryId): Promise<Category | null> {
    const row: CategoryRow | null = await this.context.client.category.findUnique({
      where: { id },
    });
    return row === null ? null : toCategory(row);
  }

  async findByName(siteId: SiteId, name: string): Promise<Category | null> {
    const row: CategoryRow | null = await this.context.client.category.findUnique({
      where: { siteId_name: { siteId, name: name.trim() } },
    });
    return row === null ? null : toCategory(row);
  }

  /** Sirve la tira de categorias del POS. Ordenada como se pinta en pantalla. */
  async listSellable(siteId: SiteId): Promise<readonly Category[]> {
    const rows: CategoryRow[] = await this.context.client.category.findMany({
      where: { siteId, isActive: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toCategory);
  }

  async listAll(siteId: SiteId): Promise<readonly Category[]> {
    const rows: CategoryRow[] = await this.context.client.category.findMany({
      where: { siteId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toCategory);
  }

  async countSellableProducts(id: CategoryId): Promise<number> {
    return this.context.client.product.count({
      where: { categoryId: id, isActive: true, deletedAt: null },
    });
  }

  async nextSortOrder(siteId: SiteId): Promise<number> {
    const result = await this.context.client.category.aggregate({
      where: { siteId },
      _max: { sortOrder: true },
    });
    return (result._max.sortOrder ?? -1) + 1;
  }

  async save(category: Category): Promise<void> {
    const data = fromCategory(category);
    await this.context.client.category.upsert({
      where: { id: data.id },
      create: data,
      update: {
        name: data.name,
        color: data.color,
        icon: data.icon,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        deletedAt: data.deletedAt,
      },
    });
  }
}
