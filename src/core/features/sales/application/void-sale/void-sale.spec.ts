import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type SaleId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { PaymentMethod } from '../../domain/payment.vo.js';
import { RegisterSaleUseCase } from '../register-sale/register-sale.usecase.js';
import { buildRegisterSaleContext, CASHIER, SITE } from '../../testing/sales.fixtures.js';
import { buildProduct, CATEGORY_IDS } from '../../../catalog/testing/catalog.fixtures.js';
import { VoidSaleUseCase } from './void-sale.usecase.js';

type Context = ReturnType<typeof buildRegisterSaleContext>;

const CASHIER_ACTOR: AuthSession = {
  userId: CASHIER,
  siteId: SITE,
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('role-cashier'),
  roleName: 'CASHIER',
  permissions: ['sale.register', 'sale.void.own'],
  isAdmin: false,
  loginAt: new Date('2026-07-27T23:30:00Z'),
  mustChangePin: false,
};

const OTHER_CASHIER: AuthSession = {
  ...CASHIER_ACTOR,
  userId: asId<UserId>('cashier-2'),
  username: 'flor',
};

const MANAGER: AuthSession = {
  ...CASHIER_ACTOR,
  userId: asId<UserId>('manager-1'),
  username: 'encargado',
  permissions: ['sale.register', 'sale.void.own', 'sale.void.any'],
};

describe('VoidSaleUseCase', () => {
  let ctx: Context;
  let saleId: SaleId;

  beforeEach(async () => {
    ctx = buildRegisterSaleContext();
    const register = new RegisterSaleUseCase(ctx);
    const sale = unwrap(
      await register.execute({
        actor: CASHIER_ACTOR,
        lines: [{ productId: asId('product-quilmes'), quantity: 1 }],
        payments: [{ method: PaymentMethod.CASH, amountCents: 250000 }],
        clientRequestId: 'sale-to-void',
      }),
    );
    saleId = sale.id;
  });

  it('el cajero puede anular su propia venta', async () => {
    const voidSale = new VoidSaleUseCase(ctx);
    const summary = unwrap(
      await voidSale.execute({ actor: CASHIER_ACTOR, saleId, reason: 'Cliente se arrepintio' }),
    );

    expect(summary.totalCents).toBe(-250000);
  });

  it('un cajero no puede anular la venta de otro', async () => {
    const voidSale = new VoidSaleUseCase(ctx);
    const result = await voidSale.execute({ actor: OTHER_CASHIER, saleId, reason: 'x' });

    expect(isErr(result) && result.error.code).toBe('SALE_VOID_FORBIDDEN');
  });

  it('un encargado con sale.void.any puede anular la venta de otro', async () => {
    const voidSale = new VoidSaleUseCase(ctx);
    const summary = unwrap(
      await voidSale.execute({ actor: MANAGER, saleId, reason: 'Error de cobro' }),
    );

    expect(summary.totalCents).toBe(-250000);
  });

  it('rechaza anular una venta inexistente', async () => {
    const voidSale = new VoidSaleUseCase(ctx);
    const result = await voidSale.execute({
      actor: CASHIER_ACTOR,
      saleId: asId('no-existe'),
      reason: 'x',
    });

    expect(isErr(result) && result.error.code).toBe('SALE_NOT_FOUND');
  });

  it('rechaza anular dos veces', async () => {
    const voidSale = new VoidSaleUseCase(ctx);
    await voidSale.execute({ actor: CASHIER_ACTOR, saleId, reason: 'primera' });

    await expect(
      voidSale.execute({ actor: CASHIER_ACTOR, saleId, reason: 'segunda' }),
    ).rejects.toThrow();
  });

  it('rechaza anular sin sesion abierta', async () => {
    ctx.cashSessions.items.clear();
    const voidSale = new VoidSaleUseCase(ctx);
    const result = await voidSale.execute({ actor: CASHIER_ACTOR, saleId, reason: 'x' });

    expect(isErr(result) && result.error.code).toBe('SALE_VOID_CLOSED_SESSION');
  });

  it('repone el stock del producto al anular la venta', async () => {
    ctx.products.seed(
      buildProduct({
        id: 'product-con-stock',
        categoryId: CATEGORY_IDS.cervezas,
        priceCents: 250000,
        trackStock: true,
        stockQty: 10,
      }),
    );
    const register = new RegisterSaleUseCase(ctx);
    const sale = unwrap(
      await register.execute({
        actor: CASHIER_ACTOR,
        lines: [{ productId: asId('product-con-stock'), quantity: 3 }],
        payments: [{ method: PaymentMethod.CASH, amountCents: 750000 }],
        clientRequestId: 'sale-con-stock',
      }),
    );

    const afterSale = await ctx.products.findById(asId('product-con-stock'));
    expect(afterSale?.stockQty).toBe(7);

    const voidSale = new VoidSaleUseCase(ctx);
    unwrap(await voidSale.execute({ actor: CASHIER_ACTOR, saleId: sale.id, reason: 'se rompio' }));

    const afterVoid = await ctx.products.findById(asId('product-con-stock'));
    expect(afterVoid?.stockQty).toBe(10);
  });
});
