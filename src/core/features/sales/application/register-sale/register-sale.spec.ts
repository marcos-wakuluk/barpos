import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type ProductId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { PaymentMethod } from '../../domain/payment.vo.js';
import { buildRegisterSaleContext, CASHIER, SITE } from '../../testing/sales.fixtures.js';
import { RegisterSaleUseCase } from './register-sale.usecase.js';

type Context = ReturnType<typeof buildRegisterSaleContext>;

const ACTOR: AuthSession = {
  userId: CASHIER,
  siteId: SITE,
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('role-cashier'),
  roleName: 'CASHIER',
  permissions: ['sale.register'],
  isAdmin: false,
  loginAt: new Date('2026-07-27T23:30:00Z'),
  mustChangePin: false,
};

describe('RegisterSaleUseCase', () => {
  let ctx: Context;
  let register: RegisterSaleUseCase;

  beforeEach(() => {
    ctx = buildRegisterSaleContext();
    register = new RegisterSaleUseCase(ctx);
  });

  it('registra la venta exacta en efectivo', async () => {
    const summary = unwrap(
      await register.execute({
        actor: ACTOR,
        lines: [{ productId: asId<ProductId>('product-quilmes'), quantity: 2 }],
        payments: [{ method: PaymentMethod.CASH, amountCents: 500000 }],
        clientRequestId: 'req-1',
      }),
    );

    expect(summary.totalCents).toBe(500000);
    expect(summary.cashTotalCents).toBe(500000);
    expect(summary.saleNumber).toBe(1);
    expect(ctx.sales.insertCalls).toBe(1);
  });

  it('calcula el vuelto cuando se entrega mas efectivo', async () => {
    const summary = unwrap(
      await register.execute({
        actor: ACTOR,
        lines: [{ productId: asId<ProductId>('product-quilmes'), quantity: 1 }],
        payments: [{ method: PaymentMethod.CASH, amountCents: 250000, tenderedCents: 300000 }],
        clientRequestId: 'req-2',
      }),
    );

    expect(summary.changeCents).toBe(50000);
  });

  it('es idempotente: el mismo clientRequestId no duplica la venta', async () => {
    const input = {
      actor: ACTOR,
      lines: [{ productId: asId<ProductId>('product-quilmes'), quantity: 1 }],
      payments: [{ method: PaymentMethod.CASH, amountCents: 250000 }],
      clientRequestId: 'req-dup',
    } as const;

    const first = unwrap(await register.execute(input));
    const second = unwrap(await register.execute(input));

    expect(second.id).toBe(first.id);
    expect(ctx.sales.insertCalls).toBe(1);
  });

  it('rechaza vender sin caja abierta', async () => {
    ctx.cashSessions.items.clear();
    const result = await register.execute({
      actor: ACTOR,
      lines: [{ productId: asId<ProductId>('product-quilmes'), quantity: 1 }],
      payments: [{ method: PaymentMethod.CASH, amountCents: 250000 }],
      clientRequestId: 'req-3',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_NO_OPEN_SESSION');
  });

  it('rechaza un producto inexistente', async () => {
    const result = await register.execute({
      actor: ACTOR,
      lines: [{ productId: asId<ProductId>('no-existe'), quantity: 1 }],
      payments: [{ method: PaymentMethod.CASH, amountCents: 250000 }],
      clientRequestId: 'req-4',
    });

    expect(isErr(result) && result.error.code).toBe('CATALOG_PRODUCT_NOT_FOUND');
  });

  it('rechaza cuando lo pagado no cubre el total', async () => {
    await expect(
      register.execute({
        actor: ACTOR,
        lines: [{ productId: asId<ProductId>('product-quilmes'), quantity: 2 }],
        payments: [{ method: PaymentMethod.CASH, amountCents: 250000 }],
        clientRequestId: 'req-5',
      }),
    ).rejects.toThrow();
  });

  it('numera las ventas de forma incremental dentro de la misma sesion', async () => {
    const line = { productId: asId<ProductId>('product-quilmes'), quantity: 1 } as const;
    const pay = { method: PaymentMethod.CASH, amountCents: 250000 } as const;

    const first = unwrap(
      await register.execute({
        actor: ACTOR,
        lines: [line],
        payments: [pay],
        clientRequestId: 'a',
      }),
    );
    const second = unwrap(
      await register.execute({
        actor: ACTOR,
        lines: [line],
        payments: [pay],
        clientRequestId: 'b',
      }),
    );

    expect(first.saleNumber).toBe(1);
    expect(second.saleNumber).toBe(2);
  });
});
