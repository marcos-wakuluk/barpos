import type { CategoryId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Category } from '../category.entity.js';

export interface CategoryRepository {
  findById(id: CategoryId): Promise<Category | null>;
  findByName(siteId: SiteId, name: string): Promise<Category | null>;
  /** Solo las visibles en el POS, ya ordenadas por `sortOrder`. */
  listSellable(siteId: SiteId): Promise<readonly Category[]>;
  listAll(siteId: SiteId): Promise<readonly Category[]>;
  countSellableProducts(id: CategoryId): Promise<number>;
  nextSortOrder(siteId: SiteId): Promise<number>;
  save(category: Category): Promise<void>;
}
