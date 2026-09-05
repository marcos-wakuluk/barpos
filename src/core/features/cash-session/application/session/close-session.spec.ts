import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashTotals } from '../../domain/cash-totals.vo.js';
import { Money } from '../../../../shared/domain/money.js';
import { buildCashContext, SITE } from '../../testing/cash.fixtures.js';
import { CloseCashSessionUseCase } from './close-cash-session.usecase.js';
import { OpenCashSessionUseCase } from './open-cash-session.usecase.js';
import { PeekCashSessionUseCase } from './peek-cash-session.usecase.js';

type Context = ReturnType<typeof buildCashContext>;

const ACTOR: AuthSession = {
  userId: asId<UserId>('cashier-1'),
  siteId: SITE,
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('role-cashier'),
  roleName: 'CASHIER',
  permissions: ['cash.close'],
  isAdmin: false,
  loginAt: new Date('2026-07-27T23:00:00Z'),
  mustChangePin: false,
};

describe('CloseCashSessionUseCase', () => {
  let ctx: Context;
  let close: CloseCashSessionUseCase;

  beforeEach(async () => {
    ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ACTOR, openingCents: 500000 });
    close = new CloseCashSessionUseCase(ctx);
  });

  it('cierra sin diferencia cuando lo contado coincide con lo esperado', async () => {
    const result = unwrap(await close.execute({ actor: ACTOR, countedCents: 500000 }));

    expect(result.expectedCents).toBe(500000);
    expect(result.differenceCents).toBe(0);
  });

  it('calcula la diferencia contra las ventas en efectivo del turno', async () => {
    ctx.cashSessions.totals = CashTotals.of({
      cashSales: Money.fromCents(200000),
      cashVoids: Money.zero(),
      deposits: Money.zero(),
      withdrawals: Money.zero(),
      expenses: Money.zero(),
    });

    const result = unwrap(await close.execute({ actor: ACTOR, countedCents: 700000 }));
    expect(result.expectedCents).toBe(700000);
    expect(result.differenceCents).toBe(0);
  });

  it('exige nota si la diferencia supera el umbral', async () => {
    await expect(close.execute({ actor: ACTOR, countedCents: 100000 })).rejects.toThrow(
      /justificar/,
    );
  });

  it('acepta la diferencia si viene con nota', async () => {
    const result = unwrap(
      await close.execute({ actor: ACTOR, countedCents: 100000, note: 'Falto un billete' }),
    );
    expect(result.differenceCents).toBe(-400000);
  });

  it('rechaza cerrar sin caja abierta', async () => {
    ctx.cashSessions.items.clear();
    const result = await close.execute({ actor: ACTOR, countedCents: 500000 });
    expect(isErr(result) && result.error.code).toBe('CASH_NO_OPEN_SESSION');
  });
});

describe('PeekCashSessionUseCase', () => {
  it('informa el esperado sin cerrar el turno', async () => {
    const ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ACTOR, openingCents: 500000 });
    const peek = new PeekCashSessionUseCase(ctx.cashSessions, ctx.deviceId);

    const result = unwrap(await peek.execute());
    expect(result.expectedCents).toBe(500000);

    const stillOpen = await ctx.cashSessions.findOpenByDevice(ctx.deviceId);
    expect(stillOpen?.isOpen).toBe(true);
  });

  it('falla sin caja abierta', async () => {
    const ctx = buildCashContext();
    const peek = new PeekCashSessionUseCase(ctx.cashSessions, ctx.deviceId);
    const result = await peek.execute();
    expect(isErr(result) && result.error.code).toBe('CASH_NO_OPEN_SESSION');
  });

  it('informa las transferencias del turno por separado del efectivo (no tocan el cajon)', async () => {
    const ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ACTOR, openingCents: 500000 });
    ctx.cashSessions.totals = CashTotals.of({
      cashSales: Money.fromCents(300000),
      cashVoids: Money.zero(),
      deposits: Money.zero(),
      withdrawals: Money.zero(),
      expenses: Money.zero(),
      transferSales: Money.fromCents(150000),
    });
    const peek = new PeekCashSessionUseCase(ctx.cashSessions, ctx.deviceId);

    const result = unwrap(await peek.execute());

    // Efectivo esperado: apertura + ventas en efectivo, sin las transferencias.
    expect(result.expectedCents).toBe(800000);
    expect(result.transferCents).toBe(150000);
  });
});
