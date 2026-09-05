import type { CategoryId, ProductId } from '../../../../shared/kernel/branded-id.js';
import type { Product } from '../../domain/product.entity.js';

export interface ProductSummary {
  readonly id: ProductId;
  readonly categoryId: CategoryId;
  readonly name: string;
  readonly shortName: string | null;
  readonly buttonLabel: string;
  readonly sku: string | null;
  readonly priceCents: number;
  readonly color: string | null;
  readonly icon: string | null;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly isFavorite: boolean;
  readonly isSellable: boolean;
  readonly trackStock: boolean;
  readonly stockQty: number | null;
  readonly isInStock: boolean;
}

export const toProductSummary = (product: Product): ProductSummary => ({
  id: product.id,
  categoryId: product.categoryId,
  name: product.name,
  shortName: product.shortName,
  buttonLabel: product.buttonLabel,
  sku: product.sku,
  priceCents: product.price.cents,
  color: product.color?.value ?? null,
  icon: product.icon,
  sortOrder: product.sortOrder,
  isActive: product.isActive,
  isFavorite: product.isFavorite,
  isSellable: product.isSellable,
  trackStock: product.trackStock,
  stockQty: product.stockQty,
  isInStock: product.isInStock,
});
