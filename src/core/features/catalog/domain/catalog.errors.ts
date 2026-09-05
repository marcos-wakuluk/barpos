import { BusinessRuleError, ConflictError, NotFoundError } from '../../../shared/kernel/errors.js';

export const CatalogErrors = {
  categoryNotFound: (id: string): NotFoundError =>
    new NotFoundError('CATALOG_CATEGORY_NOT_FOUND', 'Categoria inexistente', { id }),

  productNotFound: (id: string): NotFoundError =>
    new NotFoundError('CATALOG_PRODUCT_NOT_FOUND', 'Producto inexistente', { id }),

  categoryNameTaken: (name: string): ConflictError =>
    new ConflictError('CATALOG_CATEGORY_NAME_TAKEN', 'Ya existe una categoria con ese nombre', {
      name,
    }),

  skuTaken: (sku: string): ConflictError =>
    new ConflictError('CATALOG_SKU_TAKEN', 'Ya existe un producto con ese codigo', { sku }),

  categoryHasProducts: (count: number): BusinessRuleError =>
    new BusinessRuleError(
      'CATALOG_CATEGORY_HAS_PRODUCTS',
      'La categoria tiene productos activos: movelos o archivalos primero',
      { count },
    ),

  invalidName: (reason: string): BusinessRuleError =>
    new BusinessRuleError('CATALOG_INVALID_NAME', reason),

  invalidPrice: (reason: string): BusinessRuleError =>
    new BusinessRuleError('CATALOG_INVALID_PRICE', reason),

  invalidColor: (value: string): BusinessRuleError =>
    new BusinessRuleError('CATALOG_INVALID_COLOR', 'El color debe ser hexadecimal (#RRGGBB)', {
      value,
    }),

  stockNotTracked: (): BusinessRuleError =>
    new BusinessRuleError(
      'CATALOG_STOCK_NOT_TRACKED',
      'El producto no tiene control de stock activo',
    ),

  invalidStock: (value: number): BusinessRuleError =>
    new BusinessRuleError(
      'CATALOG_INVALID_STOCK',
      'La cantidad de stock debe ser un entero no negativo',
      {
        value,
      },
    ),
};
