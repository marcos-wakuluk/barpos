import {
  asId,
  type CategoryId,
  type ProductId,
  type SiteId,
} from '../../../shared/kernel/branded-id.js';
import { Money } from '../../../shared/domain/money.js';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import { Category } from '../domain/category.entity.js';
import { Product } from '../domain/product.entity.js';
import {
  InMemoryAuditRepository,
  InMemoryCategoryRepository,
  InMemoryProductRepository,
  PassthroughUnitOfWork,
} from './catalog.doubles.js';

export const SITE = asId<SiteId>('site-1');
export const NOW = new Date('2026-07-27T23:00:00Z');

export const CATEGORY_IDS = {
  cervezas: asId<CategoryId>('category-cervezas'),
  tragos: asId<CategoryId>('category-tragos'),
};

export const PRODUCT_IDS = {
  quilmes: asId<ProductId>('product-quilmes'),
  fernet: asId<ProductId>('product-fernet'),
};

export const buildCategories = (): Category[] => [
  Category.create({
    id: CATEGORY_IDS.cervezas,
    siteId: SITE,
    name: 'Cervezas',
    color: '#f2a900',
    sortOrder: 0,
  }),
  Category.create({
    id: CATEGORY_IDS.tragos,
    siteId: SITE,
    name: 'Tragos',
    color: '#7a1f9c',
    sortOrder: 1,
  }),
];

export const buildProduct = (overrides: {
  id?: string;
  categoryId?: CategoryId;
  name?: string;
  priceCents?: number;
  sku?: string | null;
  trackStock?: boolean;
  stockQty?: number | null;
}): Product =>
  Product.create({
    id: asId<ProductId>(overrides.id ?? PRODUCT_IDS.quilmes),
    siteId: SITE,
    categoryId: overrides.categoryId ?? CATEGORY_IDS.cervezas,
    name: overrides.name ?? 'Quilmes 1L',
    price: Money.fromCents(overrides.priceCents ?? 250000),
    sku: overrides.sku ?? null,
    ...(overrides.trackStock !== undefined && { trackStock: overrides.trackStock }),
    ...(overrides.stockQty !== undefined && { stockQty: overrides.stockQty }),
  });

/** Contexto completo de catalogo cableado con dobles. */
export const buildCatalogContext = (): {
  categories: InMemoryCategoryRepository;
  products: InMemoryProductRepository;
  audit: InMemoryAuditRepository;
  clock: FixedClock;
  ids: SequentialIdGenerator;
  unitOfWork: PassthroughUnitOfWork;
  siteId: SiteId;
  deviceName: string;
} => ({
  categories: new InMemoryCategoryRepository(),
  products: new InMemoryProductRepository(),
  audit: new InMemoryAuditRepository(),
  clock: new FixedClock(NOW),
  ids: new SequentialIdGenerator('gen'),
  unitOfWork: new PassthroughUnitOfWork(),
  siteId: SITE,
  deviceName: 'Barra 1',
});
