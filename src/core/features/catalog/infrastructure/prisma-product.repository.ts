import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { ProductRow } from '../../../shared/infrastructure/prisma/rows.js';
import type { CategoryId, ProductId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { ProductRepository } from '../domain/ports/product.repository.js';
import type { Product } from '../domain/product.entity.js';
import { fromProduct, toProduct } from './catalog.mappers.js';

/** Orden de la grilla del POS: primero favoritos, despues el orden manual. */
const POS_ORDER = [
  { isFavorite: 'desc' as const },
  { sortOrder: 'asc' as const },
  { name: 'asc' as const },
];

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: ProductId): Promise<Product | null> {
    const row: ProductRow | null = await this.context.client.product.findUnique({ where: { id } });
    return row === null ? null : toProduct(row);
  }

  async findBySku(siteId: SiteId, sku: string): Promise<Product | null> {
    const row: ProductRow | null = await this.context.client.product.findUnique({
      where: { siteId_sku: { siteId, sku: sku.trim().toUpperCase() } },
    });
    return row === null ? null : toProduct(row);
  }

  /**
   * Catalogo completo del POS. Se lee una sola vez al arrancar y se cachea en el
   * main: en el camino critico de la venta no puede haber una consulta.
   */
  async listSellable(siteId: SiteId): Promise<readonly Product[]> {
    const rows: ProductRow[] = await this.context.client.product.findMany({
      where: { siteId, isActive: true, deletedAt: null },
      orderBy: POS_ORDER,
    });
    return rows.map(toProduct);
  }

  async listByCategory(categoryId: CategoryId): Promise<readonly Product[]> {
    const rows: ProductRow[] = await this.context.client.product.findMany({
      where: { categoryId, deletedAt: null },
      orderBy: POS_ORDER,
    });
    return rows.map(toProduct);
  }

  async listAll(siteId: SiteId): Promise<readonly Product[]> {
    const rows: ProductRow[] = await this.context.client.product.findMany({
      where: { siteId },
      orderBy: POS_ORDER,
    });
    return rows.map(toProduct);
  }

  async nextSortOrder(categoryId: CategoryId): Promise<number> {
    const result = await this.context.client.product.aggregate({
      where: { categoryId },
      _max: { sortOrder: true },
    });
    return (result._max.sortOrder ?? -1) + 1;
  }

  async save(product: Product): Promise<void> {
    const data = fromProduct(product);
    await this.context.client.product.upsert({
      where: { id: data.id },
      create: data,
      update: {
        categoryId: data.categoryId,
        name: data.name,
        shortName: data.shortName,
        sku: data.sku,
        priceCents: data.priceCents,
        color: data.color,
        icon: data.icon,
        imagePath: data.imagePath,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        isFavorite: data.isFavorite,
        trackStock: data.trackStock,
        stockQty: data.stockQty,
        deletedAt: data.deletedAt,
      },
    });
  }

  async recordPriceChange(input: {
    id: string;
    productId: ProductId;
    oldCents: number;
    newCents: number;
    changedBy: string;
    changedAt: Date;
  }): Promise<void> {
    await this.context.client.priceChange.create({ data: input });
  }
}
