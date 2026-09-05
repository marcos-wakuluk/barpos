import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import {
  buildCatalogContext,
  buildCategories,
  buildProduct,
  CATEGORY_IDS,
  PRODUCT_IDS,
  SITE,
} from '../../testing/catalog.fixtures.js';
import { ArchiveProductUseCase } from './archive-product.usecase.js';
import { ChangePriceUseCase } from './change-price.usecase.js';
import { CreateProductUseCase } from './create-product.usecase.js';
import { ListProductsUseCase } from './list-products.usecase.js';
import { UpdateProductUseCase } from './update-product.usecase.js';
import { UpdateStockUseCase } from './update-stock.usecase.js';

type Context = ReturnType<typeof buildCatalogContext>;

const ACTOR: AuthSession = {
  userId: asId<UserId>('admin-1'),
  siteId: SITE,
  username: 'admin',
  fullName: 'Administrador',
  roleId: asId('role-admin'),
  roleName: 'ADMIN',
  permissions: ['*'],
  isAdmin: true,
  loginAt: new Date('2026-07-27T23:00:00Z'),
  mustChangePin: false,
};

const withCategories = (ctx: Context): Context => {
  ctx.categories.seed(...buildCategories());
  return ctx;
};

describe('CreateProductUseCase', () => {
  let ctx: Context;
  let create: CreateProductUseCase;

  beforeEach(() => {
    ctx = withCategories(buildCatalogContext());
    create = new CreateProductUseCase(ctx);
  });

  it('crea el producto', async () => {
    const summary = unwrap(
      await create.execute({
        actor: ACTOR,
        categoryId: CATEGORY_IDS.cervezas,
        name: 'Stella Artois',
        priceCents: 300000,
      }),
    );

    expect(summary.name).toBe('Stella Artois');
    expect(summary.priceCents).toBe(300000);
    expect(summary.isSellable).toBe(true);
  });

  it('falla si la categoria no existe', async () => {
    const result = await create.execute({
      actor: ACTOR,
      categoryId: asId('no-existe'),
      name: 'x',
      priceCents: 100,
    });

    expect(isErr(result) && result.error.code).toBe('CATALOG_CATEGORY_NOT_FOUND');
  });

  it('rechaza un SKU duplicado', async () => {
    ctx.products.seed(buildProduct({ sku: 'CERV-001' }));
    const result = await create.execute({
      actor: ACTOR,
      categoryId: CATEGORY_IDS.cervezas,
      name: 'Otra',
      priceCents: 100,
      sku: 'CERV-001',
    });

    expect(isErr(result) && result.error.code).toBe('CATALOG_SKU_TAKEN');
  });

  it('rechaza un precio negativo', async () => {
    await expect(
      create.execute({
        actor: ACTOR,
        categoryId: CATEGORY_IDS.cervezas,
        name: 'x',
        priceCents: -100,
      }),
    ).rejects.toThrow();
  });
});

describe('UpdateProductUseCase', () => {
  let ctx: Context;
  let update: UpdateProductUseCase;

  beforeEach(() => {
    ctx = withCategories(buildCatalogContext());
    ctx.products.seed(buildProduct({}));
    update = new UpdateProductUseCase(ctx);
  });

  it('renombra y mueve de categoria', async () => {
    const summary = unwrap(
      await update.execute({
        actor: ACTOR,
        productId: PRODUCT_IDS.quilmes,
        name: 'Quilmes 1L helada',
        categoryId: CATEGORY_IDS.tragos,
      }),
    );

    expect(summary.name).toBe('Quilmes 1L helada');
    expect(summary.categoryId).toBe(CATEGORY_IDS.tragos);
  });

  it('falla si el producto no existe', async () => {
    const result = await update.execute({ actor: ACTOR, productId: asId('no-existe') });
    expect(isErr(result) && result.error.code).toBe('CATALOG_PRODUCT_NOT_FOUND');
  });
});

describe('ChangePriceUseCase', () => {
  let ctx: Context;
  let changePrice: ChangePriceUseCase;

  beforeEach(() => {
    ctx = withCategories(buildCatalogContext());
    ctx.products.seed(buildProduct({ priceCents: 250000 }));
    changePrice = new ChangePriceUseCase(ctx);
  });

  it('cambia el precio y deja historial', async () => {
    const summary = unwrap(
      await changePrice.execute({
        actor: ACTOR,
        productId: PRODUCT_IDS.quilmes,
        priceCents: 280000,
      }),
    );

    expect(summary.priceCents).toBe(280000);
    expect(ctx.products.priceHistory).toHaveLength(1);
    expect(ctx.products.priceHistory[0]?.oldCents).toBe(250000);
    expect(ctx.products.priceHistory[0]?.newCents).toBe(280000);
  });

  it('no deja historial si el precio no cambia', async () => {
    await changePrice.execute({ actor: ACTOR, productId: PRODUCT_IDS.quilmes, priceCents: 250000 });
    expect(ctx.products.priceHistory).toHaveLength(0);
  });
});

describe('ArchiveProductUseCase', () => {
  it('archiva el producto', async () => {
    const ctx = withCategories(buildCatalogContext());
    ctx.products.seed(buildProduct({}));
    const archive = new ArchiveProductUseCase(ctx);

    const summary = unwrap(await archive.execute({ actor: ACTOR, productId: PRODUCT_IDS.quilmes }));
    expect(summary.isSellable).toBe(false);
  });
});

describe('UpdateStockUseCase', () => {
  let ctx: Context;
  let updateStock: UpdateStockUseCase;

  beforeEach(() => {
    ctx = withCategories(buildCatalogContext());
    ctx.products.seed(buildProduct({ trackStock: true, stockQty: 10 }));
    updateStock = new UpdateStockUseCase(ctx);
  });

  it('fija el stock y lo deja auditado', async () => {
    const summary = unwrap(
      await updateStock.execute({ actor: ACTOR, productId: PRODUCT_IDS.quilmes, stockQty: 25 }),
    );

    expect(summary.trackStock).toBe(true);
    expect(summary.stockQty).toBe(25);
    expect(summary.isInStock).toBe(true);
    expect(ctx.audit.actions()).toContain('product.stock.changed');
  });

  it('falla si el producto no existe', async () => {
    const result = await updateStock.execute({
      actor: ACTOR,
      productId: asId('no-existe'),
      stockQty: 5,
    });
    expect(isErr(result) && result.error.code).toBe('CATALOG_PRODUCT_NOT_FOUND');
  });

  it('falla si el producto no controla stock', async () => {
    ctx.products.seed(buildProduct({}));
    const result = await updateStock.execute({
      actor: ACTOR,
      productId: PRODUCT_IDS.quilmes,
      stockQty: 5,
    });
    expect(isErr(result)).toBe(true);
  });
});

describe('ListProductsUseCase', () => {
  it('lista los productos del sitio', async () => {
    const ctx = withCategories(buildCatalogContext());
    ctx.products.seed(buildProduct({}));
    const list = new ListProductsUseCase(ctx.products, ctx.siteId);

    const result = unwrap(await list.execute());
    expect(result).toHaveLength(1);
  });
});
