import { beforeEach, describe, expect, it } from 'vitest';
import { isErr, isOk, unwrap } from '../../../../shared/kernel/result.js';
import { AuditAction } from '../../../audit/domain/audit-entry.js';
import { SettingKey } from '../ports/settings.repository.js';
import { buildAuthContext, buildUser, NOW, ROLE_IDS } from '../../testing/auth.fixtures.js';
import { AuthenticateService } from './authenticate.service.js';
import { LoginUseCase } from './login.usecase.js';

type Context = ReturnType<typeof buildAuthContext>;

const buildLogin = (ctx: Context): LoginUseCase =>
  new LoginUseCase({
    authenticator: new AuthenticateService(ctx),
    settings: ctx.settings,
    unitOfWork: ctx.unitOfWork,
  });

describe('LoginUseCase', () => {
  let ctx: Context;
  let login: LoginUseCase;

  beforeEach(() => {
    ctx = buildAuthContext();
    ctx.users.seed(buildUser({ username: 'nico', pin: '4071' }));
    login = buildLogin(ctx);
  });

  describe('camino feliz', () => {
    it('devuelve la sesion con los permisos ya resueltos', async () => {
      const result = await login.execute({ username: 'nico', pin: '4071' });

      expect(isOk(result)).toBe(true);
      const session = unwrap(result);
      expect(session.username).toBe('nico');
      expect(session.roleName).toBe('CASHIER');
      expect(session.permissions).toContain('sale.register');
      expect(session.isAdmin).toBe(false);
    });

    it('acepta el usuario con espacios y en mayusculas', async () => {
      expect(isOk(await login.execute({ username: '  NICO ', pin: '4071' }))).toBe(true);
    });

    it('limpia los intentos fallidos previos', async () => {
      await login.execute({ username: 'nico', pin: '0000' });
      await login.execute({ username: 'nico', pin: '4071' });

      expect(ctx.users.items.get('user-1')?.failedLogins).toBe(0);
    });

    it('registra el acceso en auditoria', async () => {
      await login.execute({ username: 'nico', pin: '4071' });
      expect(ctx.audit.actions()).toContain(AuditAction.USER_LOGIN);
    });

    it('corre dentro de una transaccion', async () => {
      await login.execute({ username: 'nico', pin: '4071' });
      expect(ctx.unitOfWork.runs).toBe(1);
    });

    it('acepta un PIN debil heredado: al verificar no se aplican reglas de fortaleza', async () => {
      ctx.users.items.clear();
      ctx.users.seed(buildUser({ username: 'vieja', pin: '1234' }));

      // '1234' jamas pasaria `Pin.create`, pero un usuario que ya lo tiene
      // debe poder entrar: si no, quedaria afuera para siempre.
      expect(isOk(await login.execute({ username: 'vieja', pin: '1234' }))).toBe(true);
    });
  });

  describe('credenciales invalidas', () => {
    it('un usuario inexistente da el MISMO error que un PIN incorrecto', async () => {
      const inexistente = await login.execute({ username: 'fantasma', pin: '4071' });
      const pinMalo = await login.execute({ username: 'nico', pin: '9999' });

      expect(isErr(inexistente)).toBe(true);
      expect(isErr(pinMalo)).toBe(true);
      if (isErr(inexistente) && isErr(pinMalo)) {
        expect(inexistente.error.code).toBe(pinMalo.error.code);
        expect(inexistente.error.code).toBe('AUTH_INVALID_CREDENTIALS');
      }
    });

    it('un PIN con formato invalido tampoco revela nada', async () => {
      const result = await login.execute({ username: 'nico', pin: 'abcd' });
      expect(isErr(result) && result.error.code).toBe('AUTH_INVALID_CREDENTIALS');
    });

    it('cada fallo incrementa el contador', async () => {
      await login.execute({ username: 'nico', pin: '9999' });
      await login.execute({ username: 'nico', pin: '9998' });

      expect(ctx.users.items.get('user-1')?.failedLogins).toBe(2);
    });

    it('audita el intento fallido sin filtrar el PIN', async () => {
      await login.execute({ username: 'nico', pin: '9999' });

      const entry = ctx.audit.entries.find((e) => e.action === AuditAction.USER_LOGIN_FAILED);
      expect(entry).toBeDefined();
      expect(JSON.stringify(entry?.metadata)).not.toContain('9999');
    });
  });

  describe('bloqueo progresivo', () => {
    it('el quinto fallo bloquea la cuenta', async () => {
      for (let i = 0; i < 4; i += 1) {
        await login.execute({ username: 'nico', pin: '9999' });
      }
      const quinto = await login.execute({ username: 'nico', pin: '9999' });

      expect(isErr(quinto) && quinto.error.code).toBe('AUTH_ACCOUNT_LOCKED');
      expect(ctx.audit.actions()).toContain(AuditAction.USER_LOCKED);
    });

    it('con la cuenta bloqueada, ni el PIN correcto entra', async () => {
      for (let i = 0; i < 5; i += 1) {
        await login.execute({ username: 'nico', pin: '9999' });
      }
      const result = await login.execute({ username: 'nico', pin: '4071' });

      expect(isErr(result) && result.error.code).toBe('AUTH_ACCOUNT_LOCKED');
    });

    it('pasado el bloqueo, el PIN correcto vuelve a entrar', async () => {
      for (let i = 0; i < 5; i += 1) {
        await login.execute({ username: 'nico', pin: '9999' });
      }
      ctx.clock.advanceMs(6_000);

      expect(isOk(await login.execute({ username: 'nico', pin: '4071' }))).toBe(true);
    });
  });

  describe('cuenta desactivada', () => {
    it('no puede entrar y el error lo dice', async () => {
      ctx.users.items.get('user-1')?.deactivate();
      const result = await login.execute({ username: 'nico', pin: '4071' });

      expect(isErr(result) && result.error.code).toBe('AUTH_ACCOUNT_INACTIVE');
    });
  });

  describe('rehash oportunista', () => {
    it('renueva el hash cuando los parametros quedaron viejos', async () => {
      ctx.hasher.rehashNeeded = true;
      await login.execute({ username: 'nico', pin: '4071' });

      // Se guarda dos veces: rehash + registro del login exitoso, misma entidad.
      expect(ctx.users.saveCalls).toBeGreaterThanOrEqual(1);
      expect(ctx.users.items.get('user-1')?.pinHash).toBe('fake$4071');
    });
  });

  describe('PIN inicial del administrador', () => {
    beforeEach(() => {
      ctx.users.items.clear();
      ctx.users.seed(
        buildUser({ id: 'admin-1', username: 'admin', pin: '471903', roleId: ROLE_IDS.admin }),
      );
    });

    it('exige cambiarlo mientras siga siendo el generado', async () => {
      const session = unwrap(await login.execute({ username: 'admin', pin: '471903' }));
      expect(session.mustChangePin).toBe(true);
      expect(session.isAdmin).toBe(true);
    });

    it('deja de exigirlo una vez rotado', async () => {
      await ctx.settings.set(SettingKey.ADMIN_PIN_ROTATED, 'true');
      const session = unwrap(await login.execute({ username: 'admin', pin: '471903' }));

      expect(session.mustChangePin).toBe(false);
    });

    it('a un cajero nunca se le exige', async () => {
      ctx.users.seed(buildUser({ username: 'nico', pin: '4071' }));
      const session = unwrap(await login.execute({ username: 'nico', pin: '4071' }));

      expect(session.mustChangePin).toBe(false);
    });
  });

  it('la sesion registra el momento del login', async () => {
    const session = unwrap(await login.execute({ username: 'nico', pin: '4071' }));
    expect(session.loginAt).toEqual(NOW);
  });
});
