import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type CategoryId, type ProductId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { UpdateProductInputDto } from '@contracts/dto/catalog.dto.js';
import type { Application } from '../../bootstrap/application.js';
import { toCategoryDto, toProductDto } from '../../catalog/catalog.presenter.js';
import type { IpcContext } from '../ipc-context.js';
import type { IpcRouter } from '../ipc-router.js';

const actorOf = (ctx: IpcContext): AuthSession => {
  if (ctx.session === null) {
    throw AuthErrors.sessionRequired();
  }
  return ctx.session;
};

export const registerCatalogHandlers = (router: IpcRouter, app: Application): void => {
  registerCategoryHandlers(router, app);
  registerProductHandlers(router, app);
};

const registerCategoryHandlers = (router: IpcRouter, app: Application): void => {
  const { catalog } = app;

  router
    .register('catalog.categories.list', async () =>
      unwrap(await catalog.listCategories.execute()).map(toCategoryDto),
    )

    .register('catalog.categories.create', async (input, ctx) =>
      toCategoryDto(
        unwrap(
          await catalog.createCategory.execute({
            actor: actorOf(ctx),
            name: input.name,
            color: input.color,
            icon: input.icon ?? null,
          }),
        ),
      ),
    )

    .register('catalog.categories.update', async (input, ctx) =>
      toCategoryDto(
        unwrap(
          await catalog.updateCategory.execute({
            actor: actorOf(ctx),
            categoryId: asId<CategoryId>(input.categoryId),
            ...(input.name === undefined ? {} : { name: input.name }),
            ...(input.color === undefined ? {} : { color: input.color }),
            ...(input.icon === undefined ? {} : { icon: input.icon }),
            ...(input.sortOrder === undefined ? {} : { sortOrder: input.sortOrder }),
            ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
          }),
        ),
      ),
    )

    .register('catalog.categories.archive', async (input, ctx) =>
      toCategoryDto(
        unwrap(
          await catalog.archiveCategory.execute({
            actor: actorOf(ctx),
            categoryId: asId<CategoryId>(input.categoryId),
          }),
        ),
      ),
    );
};

const registerProductHandlers = (router: IpcRouter, app: Application): void => {
  const { catalog } = app;

  router
    .register('catalog.products.list', async () =>
      unwrap(await catalog.listProducts.execute()).map(toProductDto),
    )

    .register('catalog.products.create', async (input, ctx) =>
      toProductDto(
        unwrap(
          await catalog.createProduct.execute({
            actor: actorOf(ctx),
            categoryId: asId<CategoryId>(input.categoryId),
            name: input.name,
            priceCents: input.priceCents,
            shortName: input.shortName ?? null,
            sku: input.sku ?? null,
            color: input.color ?? null,
            icon: input.icon ?? null,
            isFavorite: input.isFavorite ?? false,
            trackStock: input.trackStock ?? false,
            stockQty: input.stockQty ?? null,
          }),
        ),
      ),
    )

    .register('catalog.products.update', async (input, ctx) =>
      toProductDto(unwrap(await catalog.updateProduct.execute(toUpdateProductInput(input, ctx)))),
    )

    .register('catalog.products.updateStock', async (input, ctx) =>
      toProductDto(
        unwrap(
          await catalog.updateStock.execute({
            actor: actorOf(ctx),
            productId: asId<ProductId>(input.productId),
            stockQty: input.stockQty,
          }),
        ),
      ),
    );

  registerProductLifecycleHandlers(router, app);
};

const toUpdateProductInput = (
  input: UpdateProductInputDto,
  ctx: IpcContext,
): {
  actor: AuthSession;
  productId: ProductId;
  categoryId?: CategoryId;
  name?: string;
  shortName?: string | null;
  sku?: string | null;
  color?: string | null;
  icon?: string | null;
  sortOrder?: number;
  isFavorite?: boolean;
  isActive?: boolean;
  trackStock?: boolean;
  stockQty?: number | null;
} => ({
  actor: actorOf(ctx),
  productId: asId<ProductId>(input.productId),
  ...(input.categoryId === undefined ? {} : { categoryId: asId<CategoryId>(input.categoryId) }),
  ...(input.name === undefined ? {} : { name: input.name }),
  ...(input.shortName === undefined ? {} : { shortName: input.shortName }),
  ...(input.sku === undefined ? {} : { sku: input.sku }),
  ...(input.color === undefined ? {} : { color: input.color }),
  ...(input.icon === undefined ? {} : { icon: input.icon }),
  ...(input.sortOrder === undefined ? {} : { sortOrder: input.sortOrder }),
  ...(input.isFavorite === undefined ? {} : { isFavorite: input.isFavorite }),
  ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
  ...(input.trackStock === undefined ? {} : { trackStock: input.trackStock }),
  ...(input.stockQty === undefined ? {} : { stockQty: input.stockQty }),
});

const registerProductLifecycleHandlers = (router: IpcRouter, app: Application): void => {
  const { catalog } = app;

  router
    .register('catalog.products.changePrice', async (input, ctx) =>
      toProductDto(
        unwrap(
          await catalog.changePrice.execute({
            actor: actorOf(ctx),
            productId: asId<ProductId>(input.productId),
            priceCents: input.priceCents,
          }),
        ),
      ),
    )

    .register('catalog.products.archive', async (input, ctx) =>
      toProductDto(
        unwrap(
          await catalog.archiveProduct.execute({
            actor: actorOf(ctx),
            productId: asId<ProductId>(input.productId),
          }),
        ),
      ),
    );
};
