import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { CashTotals } from '../../domain/cash-totals.vo.js';
import { Money } from '../../../../shared/domain/money.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CashMovementType } from '../../domain/cash-movement.entity.js';
import { OpenCashSessionUseCase } from '../session/open-cash-session.usecase.js';
import { buildCashContext, SITE } from '../../testing/cash.fixtures.js';
import { AddMovementUseCase } from './add-movement.usecase.js';
import { ListMovementsUseCase } from './list-movements.usecase.js';

type Context = ReturnType<typeof buildCashContext>;

const ACTOR: AuthSession = {
  userId: asId<UserId>('cashier-1'),
  siteId: SITE,
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('role-cashier'),
  roleName: 'CASHIER',
  permissions: ['cash.movement'],
  isAdmin: false,
  loginAt: new Date('2026-07-27T23:00:00Z'),
  mustChangePin: false,
};

describe('AddMovementUseCase', () => {
  let ctx: Context;
  let add: AddMovementUseCase;

  beforeEach(async () => {
    ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ACTOR, openingCents: 500000 });
    add = new AddMovementUseCase(ctx);
  });

  it('agrega un retiro', async () => {
    const summary = unwrap(
      await add.execute({
        actor: ACTOR,
        type: CashMovementType.WITHDRAWAL,
        amountCents: 100000,
        reason: 'Pago a proveedor',
      }),
    );

    expect(summary.type).toBe('WITHDRAWAL');
    expect(summary.amountCents).toBe(100000);
    expect(ctx.cashSessions.movements).toHaveLength(1);
  });

  it('registra auditoria', async () => {
    await add.execute({
      actor: ACTOR,
      type: CashMovementType.DEPOSIT,
      amountCents: 50000,
      reason: 'Refuerzo',
    });
    expect(ctx.audit.actions()).toContain('cash.movement');
  });

  it('rechaza sin caja abierta', async () => {
    ctx.cashSessions.items.clear();
    const result = await add.execute({
      actor: ACTOR,
      type: CashMovementType.DEPOSIT,
      amountCents: 1000,
      reason: 'x',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_NO_OPEN_SESSION');
  });

  it('rechaza un importe no positivo', async () => {
    await expect(
      add.execute({ actor: ACTOR, type: CashMovementType.DEPOSIT, amountCents: 0, reason: 'x' }),
    ).rejects.toThrow();
  });

  it('exige motivo', async () => {
    await expect(
      add.execute({
        actor: ACTOR,
        type: CashMovementType.DEPOSIT,
        amountCents: 1000,
        reason: '  ',
      }),
    ).rejects.toThrow();
  });

  it('rechaza un retiro mayor al efectivo disponible en el cajon', async () => {
    // Apertura de 500000 y nada mas: no hay 600000 para retirar.
    const result = await add.execute({
      actor: ACTOR,
      type: CashMovementType.WITHDRAWAL,
      amountCents: 600000,
      reason: 'Intento de retiro grande',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_INSUFFICIENT_FUNDS');
    expect(ctx.cashSessions.movements).toHaveLength(0);
  });

  it('no cuenta las transferencias como efectivo disponible para retirar', async () => {
    ctx.cashSessions.totals = CashTotals.of({
      cashSales: Money.zero(),
      cashVoids: Money.zero(),
      deposits: Money.zero(),
      withdrawals: Money.zero(),
      expenses: Money.zero(),
      transferSales: Money.fromCents(1_000_000),
    });

    // Efectivo disponible sigue siendo la apertura (500000): las
    // transferencias no entran al cajon fisico.
    const result = await add.execute({
      actor: ACTOR,
      type: CashMovementType.WITHDRAWAL,
      amountCents: 600000,
      reason: 'Retiro que cuenta con las transferencias por error',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_INSUFFICIENT_FUNDS');
  });

  it('un gasto tampoco puede superar el efectivo disponible', async () => {
    const result = await add.execute({
      actor: ACTOR,
      type: CashMovementType.EXPENSE,
      amountCents: 600000,
      reason: 'Gasto grande',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_INSUFFICIENT_FUNDS');
  });

  it('un ingreso no esta limitado por el efectivo disponible', async () => {
    const summary = unwrap(
      await add.execute({
        actor: ACTOR,
        type: CashMovementType.DEPOSIT,
        amountCents: 10_000_000,
        reason: 'Refuerzo grande',
      }),
    );

    expect(summary.amountCents).toBe(10_000_000);
  });
});

describe('ListMovementsUseCase', () => {
  it('lista los movimientos de la caja abierta', async () => {
    const ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ACTOR, openingCents: 500000 });
    await new AddMovementUseCase(ctx).execute({
      actor: ACTOR,
      type: CashMovementType.EXPENSE,
      amountCents: 20000,
      reason: 'Hielo',
    });

    const list = new ListMovementsUseCase(ctx.cashSessions, ctx.deviceId);
    const result = unwrap(await list.execute());
    expect(result).toHaveLength(1);
  });

  it('devuelve vacio sin caja abierta', async () => {
    const ctx = buildCashContext();
    const list = new ListMovementsUseCase(ctx.cashSessions, ctx.deviceId);
    expect(unwrap(await list.execute())).toEqual([]);
  });
});
