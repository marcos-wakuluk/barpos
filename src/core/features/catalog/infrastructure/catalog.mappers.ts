import type { CategoryRow, ProductRow } from '../../../shared/infrastructure/prisma/rows.js';
import {
  asId,
  type CategoryId,
  type ProductId,
  type SiteId,
} from '../../../shared/kernel/branded-id.js';
import { Category } from '../domain/category.entity.js';
import { Product } from '../domain/product.entity.js';

export const toCategory = (row: CategoryRow): Category =>
  Category.fromSnapshot({
    id: asId<CategoryId>(row.id),
    siteId: asId<SiteId>(row.siteId),
    name: row.name,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    deletedAt: row.deletedAt,
  });

export const fromCategory = (category: Category): CategoryRow => {
  const s = category.toSnapshot();
  return {
    id: s.id,
    siteId: s.siteId,
    name: s.name,
    color: s.color,
    icon: s.icon,
    sortOrder: s.sortOrder,
    isActive: s.isActive,
    deletedAt: s.deletedAt,
  };
};

export const toProduct = (row: ProductRow): Product =>
  Product.fromSnapshot({
    id: asId<ProductId>(row.id),
    siteId: asId<SiteId>(row.siteId),
    categoryId: asId<CategoryId>(row.categoryId),
    name: row.name,
    shortName: row.shortName,
    sku: row.sku,
    priceCents: row.priceCents,
    color: row.color,
    icon: row.icon,
    imagePath: row.imagePath,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    isFavorite: row.isFavorite,
    trackStock: row.trackStock,
    stockQty: row.stockQty,
    deletedAt: row.deletedAt,
  });

export const fromProduct = (product: Product): ProductRow => {
  const s = product.toSnapshot();
  return {
    id: s.id,
    siteId: s.siteId,
    categoryId: s.categoryId,
    name: s.name,
    shortName: s.shortName,
    sku: s.sku,
    priceCents: s.priceCents,
    color: s.color,
    icon: s.icon,
    imagePath: s.imagePath,
    sortOrder: s.sortOrder,
    isActive: s.isActive,
    isFavorite: s.isFavorite,
    trackStock: s.trackStock,
    stockQty: s.stockQty,
    deletedAt: s.deletedAt,
  };
};
