import { beforeEach, describe, expect, it } from 'vitest';
import { isErr, isOk, unwrap } from '../../../../shared/kernel/result.js';
import { AuditAction } from '../../../audit/domain/audit-entry.js';
import { Permission } from '../../domain/permissions.js';
import { buildAuthContext, buildUser, ROLE_IDS } from '../../testing/auth.fixtures.js';
import { AuthenticateService } from '../login/authenticate.service.js';
import { AuthorizeUseCase } from './authorize.usecase.js';

type Context = ReturnType<typeof buildAuthContext>;

const buildAuthorize = (ctx: Context): AuthorizeUseCase =>
  new AuthorizeUseCase({
    authenticator: new AuthenticateService(ctx),
    audit: ctx.audit,
    clock: ctx.clock,
    ids: ctx.ids,
    unitOfWork: ctx.unitOfWork,
    deviceName: ctx.deviceName,
  });

describe('AuthorizeUseCase', () => {
  let ctx: Context;
  let authorize: AuthorizeUseCase;

  beforeEach(() => {
    ctx = buildAuthContext();
    ctx.users.seed(
      buildUser({ id: 'u-cajero', username: 'nico', pin: '4071' }),
      buildUser({
        id: 'u-encargado',
        username: 'lucia',
        pin: '8264',
        fullName: 'Lucia Diaz',
        roleId: ROLE_IDS.manager,
      }),
    );
    authorize = buildAuthorize(ctx);
  });

  it('un encargado autoriza anular una venta', async () => {
    const grant = unwrap(
      await authorize.execute({
        username: 'lucia',
        pin: '8264',
        permission: Permission.SALE_VOID_ANY,
        action: 'anular venta #145',
      }),
    );

    expect(grant.authorizedById).toBe('u-encargado');
    expect(grant.authorizedByName).toBe('Lucia Diaz');
  });

  it('un cajero no puede autorizar lo que no le corresponde', async () => {
    const result = await authorize.execute({
      username: 'nico',
      pin: '4071',
      permission: Permission.SALE_VOID_ANY,
      action: 'anular venta #145',
    });

    expect(isErr(result) && result.error.code).toBe('AUTH_MISSING_PERMISSION');
  });

  it('con credenciales incorrectas no autoriza', async () => {
    const result = await authorize.execute({
      username: 'lucia',
      pin: '0000',
      permission: Permission.SALE_VOID_ANY,
      action: 'anular venta #145',
    });

    expect(isErr(result) && result.error.code).toBe('AUTH_INVALID_CREDENTIALS');
  });

  it('registra quien autorizo y que accion', async () => {
    await authorize.execute({
      username: 'lucia',
      pin: '8264',
      permission: Permission.SALE_VOID_ANY,
      action: 'anular venta #145',
    });

    const entry = ctx.audit.entries.find((e) => e.action === AuditAction.USER_AUTHORIZED);
    expect(entry?.metadata).toMatchObject({
      username: 'lucia',
      permission: Permission.SALE_VOID_ANY,
      authorizedAction: 'anular venta #145',
    });
  });

  it('el administrador autoriza cualquier permiso por comodin', async () => {
    ctx.users.seed(
      buildUser({ id: 'u-admin', username: 'admin', pin: '471903', roleId: ROLE_IDS.admin }),
    );

    const result = await authorize.execute({
      username: 'admin',
      pin: '471903',
      permission: 'permiso.que.no.existe.todavia',
      action: 'lo que sea',
    });

    expect(isOk(result)).toBe(true);
  });

  it('autorizar no abre una sesion: solo habilita una accion', async () => {
    const grant = unwrap(
      await authorize.execute({
        username: 'lucia',
        pin: '8264',
        permission: Permission.SALE_VOID_ANY,
        action: 'anular venta #145',
      }),
    );

    expect(Object.keys(grant).sort()).toEqual(['authorizedById', 'authorizedByName']);
  });
});
