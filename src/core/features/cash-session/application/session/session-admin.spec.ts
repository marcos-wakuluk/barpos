import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { buildCashContext, SITE } from '../../testing/cash.fixtures.js';
import { GetOpenSessionUseCase } from './get-open-session.usecase.js';
import { OpenCashSessionUseCase } from './open-cash-session.usecase.js';

type Context = ReturnType<typeof buildCashContext>;

const ACTOR: AuthSession = {
  userId: asId<UserId>('cashier-1'),
  siteId: SITE,
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('role-cashier'),
  roleName: 'CASHIER',
  permissions: ['cash.open'],
  isAdmin: false,
  loginAt: new Date('2026-07-27T23:00:00Z'),
  mustChangePin: false,
};

describe('OpenCashSessionUseCase', () => {
  let ctx: Context;
  let open: OpenCashSessionUseCase;

  beforeEach(() => {
    ctx = buildCashContext();
    open = new OpenCashSessionUseCase(ctx);
  });

  it('abre la caja con el fondo inicial', async () => {
    const summary = unwrap(await open.execute({ actor: ACTOR, openingCents: 500000 }));

    expect(summary.status).toBe('OPEN');
    expect(summary.openingCents).toBe(500000);
    expect(summary.sessionNumber).toBe(1);
  });

  it('registra auditoria', async () => {
    await open.execute({ actor: ACTOR, openingCents: 500000 });
    expect(ctx.audit.actions()).toContain('cash.opened');
  });

  it('rechaza abrir una segunda caja en el mismo puesto', async () => {
    await open.execute({ actor: ACTOR, openingCents: 500000 });
    const result = await open.execute({ actor: ACTOR, openingCents: 100000 });

    expect(isErr(result) && result.error.code).toBe('CASH_SESSION_ALREADY_OPEN');
  });

  it('rechaza un fondo inicial negativo', async () => {
    await expect(open.execute({ actor: ACTOR, openingCents: -100 })).rejects.toThrow();
  });
});

describe('GetOpenSessionUseCase', () => {
  it('devuelve null si no hay caja abierta', async () => {
    const ctx = buildCashContext();
    const get = new GetOpenSessionUseCase(ctx.cashSessions, ctx.deviceId);

    expect(unwrap(await get.execute())).toBeNull();
  });

  it('devuelve la caja abierta del puesto', async () => {
    const ctx = buildCashContext();
    const open = new OpenCashSessionUseCase(ctx);
    await open.execute({ actor: ACTOR, openingCents: 500000 });

    const get = new GetOpenSessionUseCase(ctx.cashSessions, ctx.deviceId);
    const summary = unwrap(await get.execute());
    expect(summary?.status).toBe('OPEN');
  });
});
