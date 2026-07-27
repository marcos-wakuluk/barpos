import type { CategoryId, ProductId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Product } from '../product.entity.js';

export interface ProductRepository {
  findById(id: ProductId): Promise<Product | null>;
  findBySku(siteId: SiteId, sku: string): Promise<Product | null>;
  /** Catalogo completo del POS: se carga una vez y se cachea en el main (ADR-001). */
  listSellable(siteId: SiteId): Promise<readonly Product[]>;
  listByCategory(categoryId: CategoryId): Promise<readonly Product[]>;
  listAll(siteId: SiteId): Promise<readonly Product[]>;
  nextSortOrder(categoryId: CategoryId): Promise<number>;
  save(product: Product): Promise<void>;
  /** Historial de precios: se escribe en la misma transaccion que el producto. */
  recordPriceChange(input: {
    id: string;
    productId: ProductId;
    oldCents: number;
    newCents: number;
    changedBy: string;
    changedAt: Date;
  }): Promise<void>;
}
