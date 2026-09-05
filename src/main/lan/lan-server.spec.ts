import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { asId, type CategoryId } from '@core/shared/kernel/branded-id.js';
import { NoopLogger } from '@core/shared/kernel/logger.js';
import { SequentialIdGenerator } from '@core/shared/kernel/id.js';
import { unwrap } from '@core/shared/kernel/result.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import { AuthenticateService } from '@core/features/auth/application/login/authenticate.service.js';
import { LoginUseCase } from '@core/features/auth/application/login/login.usecase.js';
import {
  buildAuthContext,
  buildUser,
  ROLE_IDS,
} from '@core/features/auth/testing/auth.fixtures.js';
import { CreateProductUseCase } from '@core/features/catalog/application/products/create-product.usecase.js';
import { ListProductsUseCase } from '@core/features/catalog/application/products/list-products.usecase.js';
import {
  buildCatalogContext,
  buildCategories,
  CATEGORY_IDS,
} from '@core/features/catalog/testing/catalog.fixtures.js';
import { toProductDto } from '../catalog/catalog.presenter.js';
import { accessMiddleware } from '../ipc/middlewares/access.middleware.js';
import { IpcRouter } from '../ipc/ipc-router.js';
import { LanServer } from './lan-server.js';

/**
 * Spike: el mismo router IPC, servido por HTTP.
 *
 * No usa mocks de HTTP: levanta un `LanServer` real en un puerto libre y le
 * pega con `fetch`, como haria de verdad la maquina CLIENT. Los casos de uso
 * de catalogo y el login tambien son los reales — lo unico "de prueba" son
 * los repositorios en memoria (los mismos dobles que usa el resto de la
 * suite), asi que lo que se prueba es exactamente el mecanismo de transporte
 * nuevo: validacion Zod, permisos y sesion por token, todo antes de tocar la
 * base real.
 */
describe('LanServer (spike multipuesto)', () => {
  let server: LanServer;
  let baseUrl: string;

  const authCtx = buildAuthContext();
  authCtx.users.seed(
    buildUser({ id: 'user-barman', username: 'barman', pin: '1234', roleId: ROLE_IDS.barman }),
    // BARMAN alcanza para el login y para listar catalogo, pero no para crear
    // productos (le falta `catalog.write`, a proposito). El paso de "crear"
    // de este spike prueba el mecanismo de transporte de punta a punta, asi
    // que loguea con un rol que si tiene ese permiso.
    buildUser({ id: 'user-manager', username: 'manager', pin: '5678', roleId: ROLE_IDS.manager }),
  );
  const login = new LoginUseCase({
    authenticator: new AuthenticateService(authCtx),
    settings: authCtx.settings,
    unitOfWork: authCtx.unitOfWork,
  });

  const catalogCtx = buildCatalogContext();
  catalogCtx.categories.seed(...buildCategories());
  const listProducts = new ListProductsUseCase(catalogCtx.products, catalogCtx.siteId);
  const createProduct = new CreateProductUseCase(catalogCtx);

  beforeEach(async () => {
    const router = new IpcRouter(new NoopLogger(), new SequentialIdGenerator('req'), () => null);
    router.use(accessMiddleware);

    router
      .register('catalog.products.list', async () =>
        unwrap(await listProducts.execute()).map(toProductDto),
      )
      .register('catalog.products.create', async (input, ctx) => {
        if (ctx.session === null) {
          throw AuthErrors.sessionRequired();
        }
        return toProductDto(
          unwrap(
            await createProduct.execute({
              actor: ctx.session,
              categoryId: asId<CategoryId>(input.categoryId),
              name: input.name,
              priceCents: input.priceCents,
            }),
          ),
        );
      });

    server = new LanServer({ router, login, logger: new NoopLogger(), port: 0 });
    await server.start();
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address}`;
  });

  afterEach(async () => {
    await server.stop();
  });

  it('rechaza login con PIN incorrecto', async () => {
    const res = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'barman', pin: '0000' }),
    });
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(false);
  });

  it('loguea, lista y crea un producto de punta a punta por HTTP', async () => {
    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'manager', pin: '5678' }),
    });
    const loginBody = (await loginRes.json()) as {
      ok: boolean;
      data: { token: string; session: { roleName: string } };
    };
    expect(loginBody.ok).toBe(true);
    expect(loginBody.data.session.roleName).toBe('MANAGER');
    const { token } = loginBody.data;

    const listRes = await fetch(`${baseUrl}/invoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel: 'catalog.products.list', payload: undefined }),
    });
    const listBody = (await listRes.json()) as { ok: boolean; data: unknown[] };
    expect(listBody.ok).toBe(true);
    expect(listBody.data).toEqual([]);

    const createRes = await fetch(`${baseUrl}/invoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        channel: 'catalog.products.create',
        payload: { categoryId: CATEGORY_IDS.cervezas, name: 'Fernet con Coca', priceCents: 350000 },
      }),
    });
    const createBody = (await createRes.json()) as { ok: boolean; data: { name: string } };
    expect(createBody.ok).toBe(true);
    expect(createBody.data.name).toBe('Fernet con Coca');
  });

  it('rechaza una llamada sin token de sesion', async () => {
    const res = await fetch(`${baseUrl}/invoke`, {
      method: 'POST',
      body: JSON.stringify({ channel: 'catalog.products.list', payload: undefined }),
    });
    const body = (await res.json()) as { ok: boolean; error: { code: string } };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('AUTH_SESSION_REQUIRED');
  });

  it('rechaza un canal inexistente', async () => {
    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'barman', pin: '1234' }),
    });
    const { data } = (await loginRes.json()) as { data: { token: string } };

    const res = await fetch(`${baseUrl}/invoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${data.token}` },
      body: JSON.stringify({ channel: 'no.existe', payload: undefined }),
    });
    const body = (await res.json()) as { ok: boolean; error: { code: string } };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('UNKNOWN_CHANNEL');
  });
});
