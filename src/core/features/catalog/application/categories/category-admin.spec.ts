import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import {
  buildCatalogContext,
  buildCategories,
  CATEGORY_IDS,
  SITE,
} from '../../testing/catalog.fixtures.js';
import { ArchiveCategoryUseCase } from './archive-category.usecase.js';
import { CreateCategoryUseCase } from './create-category.usecase.js';
import { ListCategoriesUseCase } from './list-categories.usecase.js';
import { UpdateCategoryUseCase } from './update-category.usecase.js';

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

describe('CreateCategoryUseCase', () => {
  let ctx: Context;
  let create: CreateCategoryUseCase;

  beforeEach(() => {
    ctx = buildCatalogContext();
    create = new CreateCategoryUseCase(ctx);
  });

  it('crea la categoria con orden incremental', async () => {
    ctx.categories.seed(...buildCategories());
    const summary = unwrap(
      await create.execute({ actor: ACTOR, name: 'Tragos largos', color: '#123abc' }),
    );

    expect(summary.name).toBe('Tragos largos');
    expect(summary.sortOrder).toBe(2);
    expect(summary.isActive).toBe(true);
  });

  it('rechaza un nombre duplicado', async () => {
    ctx.categories.seed(...buildCategories());
    const result = await create.execute({ actor: ACTOR, name: 'Cervezas', color: '#123abc' });

    expect(isErr(result) && result.error.code).toBe('CATALOG_CATEGORY_NAME_TAKEN');
  });

  it('registra auditoria', async () => {
    await create.execute({ actor: ACTOR, name: 'Vinos', color: '#123abc' });
    expect(ctx.audit.actions()).toContain('category.created');
  });
});

describe('UpdateCategoryUseCase', () => {
  let ctx: Context;
  let update: UpdateCategoryUseCase;

  beforeEach(() => {
    ctx = buildCatalogContext();
    ctx.categories.seed(...buildCategories());
    update = new UpdateCategoryUseCase(ctx);
  });

  it('renombra y recolorea', async () => {
    const summary = unwrap(
      await update.execute({
        actor: ACTOR,
        categoryId: CATEGORY_IDS.cervezas,
        name: 'Cervezas artesanales',
        color: '#ff0000',
      }),
    );

    expect(summary.name).toBe('Cervezas artesanales');
    expect(summary.color).toBe('#ff0000');
  });

  it('rechaza el nombre de otra categoria', async () => {
    const result = await update.execute({
      actor: ACTOR,
      categoryId: CATEGORY_IDS.cervezas,
      name: 'Tragos',
    });

    expect(isErr(result) && result.error.code).toBe('CATALOG_CATEGORY_NAME_TAKEN');
  });

  it('falla si la categoria no existe', async () => {
    const result = await update.execute({
      actor: ACTOR,
      categoryId: asId('category-inexistente'),
      name: 'x',
    });

    expect(isErr(result) && result.error.code).toBe('CATALOG_CATEGORY_NOT_FOUND');
  });
});

describe('ArchiveCategoryUseCase', () => {
  let ctx: Context;
  let archive: ArchiveCategoryUseCase;

  beforeEach(() => {
    ctx = buildCatalogContext();
    ctx.categories.seed(...buildCategories());
    archive = new ArchiveCategoryUseCase(ctx);
  });

  it('archiva una categoria sin productos', async () => {
    const summary = unwrap(
      await archive.execute({ actor: ACTOR, categoryId: CATEGORY_IDS.cervezas }),
    );

    expect(summary.isSellable).toBe(false);
  });

  it('rechaza archivar una categoria con productos activos', async () => {
    ctx.categories.sellableCount = 3;
    const result = await archive.execute({ actor: ACTOR, categoryId: CATEGORY_IDS.cervezas });

    expect(isErr(result) && result.error.code).toBe('CATALOG_CATEGORY_HAS_PRODUCTS');
  });
});

describe('ListCategoriesUseCase', () => {
  it('lista todas las categorias del sitio', async () => {
    const ctx = buildCatalogContext();
    ctx.categories.seed(...buildCategories());
    const list = new ListCategoriesUseCase(ctx.categories, ctx.siteId);

    const result = unwrap(await list.execute());
    expect(result).toHaveLength(2);
  });
});
