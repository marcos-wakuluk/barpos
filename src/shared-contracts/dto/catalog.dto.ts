import { z } from 'zod';

export const CategorySummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  icon: z.string().nullable(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  isSellable: z.boolean(),
});

export const CreateCategoryInputSchema = z.object({
  name: z.string().min(1).max(40),
  color: z.string().min(1),
  icon: z.string().nullable().optional(),
});

export const UpdateCategoryInputSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(40).optional(),
  color: z.string().min(1).optional(),
  icon: z.string().nullable().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  isActive: z.boolean().optional(),
});

export const ArchiveCategoryInputSchema = z.object({
  categoryId: z.string().min(1),
});

export const ProductSummarySchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  buttonLabel: z.string(),
  sku: z.string().nullable(),
  priceCents: z.number().int(),
  color: z.string().nullable(),
  icon: z.string().nullable(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  isFavorite: z.boolean(),
  isSellable: z.boolean(),
  trackStock: z.boolean(),
  stockQty: z.number().int().nullable(),
  isInStock: z.boolean(),
});

export const CreateProductInputSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(60),
  priceCents: z.number().int().nonnegative(),
  shortName: z.string().nullable().optional(),
  sku: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  isFavorite: z.boolean().optional(),
  trackStock: z.boolean().optional(),
  stockQty: z.number().int().nonnegative().nullable().optional(),
});

export const UpdateProductInputSchema = z.object({
  productId: z.string().min(1),
  categoryId: z.string().min(1).optional(),
  name: z.string().min(1).max(60).optional(),
  shortName: z.string().nullable().optional(),
  sku: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  isFavorite: z.boolean().optional(),
  isActive: z.boolean().optional(),
  trackStock: z.boolean().optional(),
  stockQty: z.number().int().nonnegative().optional(),
});

export const UpdateStockInputSchema = z.object({
  productId: z.string().min(1),
  stockQty: z.number().int().nonnegative(),
});

export const ChangePriceInputSchema = z.object({
  productId: z.string().min(1),
  priceCents: z.number().int().nonnegative(),
});

export const ArchiveProductInputSchema = z.object({
  productId: z.string().min(1),
});

export type CategorySummaryDto = z.infer<typeof CategorySummarySchema>;
export type ProductSummaryDto = z.infer<typeof ProductSummarySchema>;
export type UpdateProductInputDto = z.infer<typeof UpdateProductInputSchema>;
