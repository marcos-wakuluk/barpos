import { ArchiveCategoryUseCase } from '@core/features/catalog/application/categories/archive-category.usecase.js';
import { CreateCategoryUseCase } from '@core/features/catalog/application/categories/create-category.usecase.js';
import { ListCategoriesUseCase } from '@core/features/catalog/application/categories/list-categories.usecase.js';
import { UpdateCategoryUseCase } from '@core/features/catalog/application/categories/update-category.usecase.js';
import type { CategoryAdminDependencies } from '@core/features/catalog/application/categories/category-admin.deps.js';
import { ArchiveProductUseCase } from '@core/features/catalog/application/products/archive-product.usecase.js';
import { ChangePriceUseCase } from '@core/features/catalog/application/products/change-price.usecase.js';
import { CreateProductUseCase } from '@core/features/catalog/application/products/create-product.usecase.js';
import { ListProductsUseCase } from '@core/features/catalog/application/products/list-products.usecase.js';
import { UpdateProductUseCase } from '@core/features/catalog/application/products/update-product.usecase.js';
import { UpdateStockUseCase } from '@core/features/catalog/application/products/update-stock.usecase.js';
import type { ProductAdminDependencies } from '@core/features/catalog/application/products/product-admin.deps.js';
import type { SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface CatalogModule {
  readonly listCategories: ListCategoriesUseCase;
  readonly createCategory: CreateCategoryUseCase;
  readonly updateCategory: UpdateCategoryUseCase;
  readonly archiveCategory: ArchiveCategoryUseCase;
  readonly listProducts: ListProductsUseCase;
  readonly createProduct: CreateProductUseCase;
  readonly updateProduct: UpdateProductUseCase;
  readonly changePrice: ChangePriceUseCase;
  readonly updateStock: UpdateStockUseCase;
  readonly archiveProduct: ArchiveProductUseCase;
}

export const createCatalogModule = (
  context: AppContext,
  container: DomainContainer,
  siteId: SiteId,
): CatalogModule => {
  const { repositories, unitOfWork } = container;
  const deviceName = context.config.get().device.name;

  const categoryDeps: CategoryAdminDependencies = {
    categories: repositories.categories,
    products: repositories.products,
    audit: repositories.audit,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
    siteId,
    deviceName,
  };

  const productDeps: ProductAdminDependencies = {
    products: repositories.products,
    categories: repositories.categories,
    audit: repositories.audit,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
    siteId,
    deviceName,
  };

  return {
    listCategories: new ListCategoriesUseCase(repositories.categories, siteId),
    createCategory: new CreateCategoryUseCase(categoryDeps),
    updateCategory: new UpdateCategoryUseCase(categoryDeps),
    archiveCategory: new ArchiveCategoryUseCase(categoryDeps),
    listProducts: new ListProductsUseCase(repositories.products, siteId),
    createProduct: new CreateProductUseCase(productDeps),
    updateProduct: new UpdateProductUseCase(productDeps),
    changePrice: new ChangePriceUseCase(productDeps),
    updateStock: new UpdateStockUseCase(productDeps),
    archiveProduct: new ArchiveProductUseCase(productDeps),
  };
};
