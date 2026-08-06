import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type CashSessionId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, unwrap } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { buildCashContext, SITE } from '../../testing/cash.fixtures.js';
import { ForceCloseSessionUseCase } from './force-close-session.usecase.js';
import { ListOrphanSessionsUseCase } from './list-orphan-sessions.usecase.js';
import { OpenCashSessionUseCase } from './open-cash-session.usecase.js';

type Context = ReturnType<typeof buildCashContext>;

const ADMIN: AuthSession = {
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

describe('ForceCloseSessionUseCase', () => {
  let ctx: Context;
  let forceClose: ForceCloseSessionUseCase;
  let sessionId: CashSessionId;

  beforeEach(async () => {
    ctx = buildCashContext();
    const opened = unwrap(
      await new OpenCashSessionUseCase(ctx).execute({ actor: ADMIN, openingCents: 500000 }),
    );
    sessionId = asId<CashSessionId>(opened.id);
    forceClose = new ForceCloseSessionUseCase(ctx);
  });

  it('cierra una sesion huerfana dejando constancia del motivo', async () => {
    const summary = unwrap(
      await forceClose.execute({ actor: ADMIN, sessionId, reason: 'Corte de luz anoche' }),
    );

    expect(summary.status).toBe('CLOSED');
    expect(ctx.audit.actions()).toContain('cash.forceClosed');
  });

  it('falla si la sesion no existe', async () => {
    const result = await forceClose.execute({
      actor: ADMIN,
      sessionId: asId('no-existe'),
      reason: 'x',
    });

    expect(isErr(result) && result.error.code).toBe('CASH_SESSION_NOT_FOUND');
  });
});

describe('ListOrphanSessionsUseCase', () => {
  it('lista sesiones abiertas de dias anteriores', async () => {
    const ctx = buildCashContext();
    await new OpenCashSessionUseCase(ctx).execute({ actor: ADMIN, openingCents: 500000 });

    const list = new ListOrphanSessionsUseCase(ctx.cashSessions, ctx.clock, ctx.siteId);
    const result = unwrap(await list.execute());
    expect(result).toHaveLength(1);
  });
});
