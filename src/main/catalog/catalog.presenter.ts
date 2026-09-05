import type { CategorySummary } from '@core/features/catalog/application/categories/category-summary.js';
import type { ProductSummary } from '@core/features/catalog/application/products/product-summary.js';
import type { CategorySummaryDto, ProductSummaryDto } from '@contracts/dto/catalog.dto.js';

export const toCategoryDto = (category: CategorySummary): CategorySummaryDto => ({
  id: category.id,
  name: category.name,
  color: category.color,
  icon: category.icon,
  sortOrder: category.sortOrder,
  isActive: category.isActive,
  isSellable: category.isSellable,
});

export const toProductDto = (product: ProductSummary): ProductSummaryDto => ({
  id: product.id,
  categoryId: product.categoryId,
  name: product.name,
  shortName: product.shortName,
  buttonLabel: product.buttonLabel,
  sku: product.sku,
  priceCents: product.priceCents,
  color: product.color,
  icon: product.icon,
  sortOrder: product.sortOrder,
  isActive: product.isActive,
  isFavorite: product.isFavorite,
  isSellable: product.isSellable,
  trackStock: product.trackStock,
  stockQty: product.stockQty,
  isInStock: product.isInStock,
});
