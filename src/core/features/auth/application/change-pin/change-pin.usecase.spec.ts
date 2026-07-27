import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, isOk } from '../../../../shared/kernel/result.js';
import { AuditAction } from '../../../audit/domain/audit-entry.js';
import { buildAuthContext, buildUser, ROLE_IDS } from '../../testing/auth.fixtures.js';
import { SettingKey } from '../ports/settings.repository.js';
import { ChangePinUseCase } from './change-pin.usecase.js';

type Context = ReturnType<typeof buildAuthContext>;

describe('ChangePinUseCase', () => {
  let ctx: Context;
  let changePin: ChangePinUseCase;

  beforeEach(() => {
    ctx = buildAuthContext();
    ctx.users.seed(buildUser({ username: 'nico', pin: '4071' }));
    changePin = new ChangePinUseCase(ctx);
  });

  it('cambia el PIN cuando el actual es correcto', async () => {
    const result = await changePin.execute({
      userId: asId<UserId>('user-1'),
      currentPin: '4071',
      newPin: '8264',
    });

    expect(isOk(result)).toBe(true);
    expect(ctx.users.items.get('user-1')?.pinHash).toBe('fake$8264');
  });

  it('exige el PIN actual aunque el usuario ya este autenticado', async () => {
    const result = await changePin.execute({
      userId: asId<UserId>('user-1'),
      currentPin: '9999',
      newPin: '8264',
    });

    expect(isErr(result) && result.error.code).toBe('AUTH_INVALID_CREDENTIALS');
    expect(ctx.users.items.get('user-1')?.pinHash).toBe('fake$4071');
  });

  it('rechaza repetir el PIN actual', async () => {
    const result = await changePin.execute({
      userId: asId<UserId>('user-1'),
      currentPin: '4071',
      newPin: '4071',
    });

    expect(isErr(result) && result.error.code).toBe('AUTH_INVALID_PIN');
  });

  it('aplica las reglas de fortaleza al PIN nuevo', async () => {
    await expect(
      changePin.execute({ userId: asId<UserId>('user-1'), currentPin: '4071', newPin: '1111' }),
    ).rejects.toThrow(/digitos iguales/);
  });

  it('rechaza un usuario inexistente', async () => {
    const result = await changePin.execute({
      userId: asId<UserId>('fantasma'),
      currentPin: '4071',
      newPin: '8264',
    });

    expect(isErr(result) && result.error.code).toBe('AUTH_USER_NOT_FOUND');
  });

  it('deja rastro del cambio propio', async () => {
    await changePin.execute({
      userId: asId<UserId>('user-1'),
      currentPin: '4071',
      newPin: '8264',
    });

    const entry = ctx.audit.entries.find((e) => e.action === AuditAction.USER_PIN_CHANGED);
    expect(entry?.metadata).toMatchObject({ self: true });
  });

  describe('administrador', () => {
    beforeEach(() => {
      ctx.users.items.clear();
      ctx.users.seed(
        buildUser({ id: 'admin-1', username: 'admin', pin: '471903', roleId: ROLE_IDS.admin }),
      );
    });

    it('exige 6 digitos', async () => {
      await expect(
        changePin.execute({
          userId: asId<UserId>('admin-1'),
          currentPin: '471903',
          newPin: '8264',
        }),
      ).rejects.toThrow(/entre 6 y 6/);
    });

    it('al cambiarlo se marca el PIN inicial como rotado', async () => {
      const result = await changePin.execute({
        userId: asId<UserId>('admin-1'),
        currentPin: '471903',
        newPin: '826405',
      });

      expect(isOk(result)).toBe(true);
      expect(await ctx.settings.get(SettingKey.ADMIN_PIN_ROTATED)).toBe('true');
    });

    it('un cajero no toca esa bandera', async () => {
      ctx.users.seed(buildUser({ username: 'nico', pin: '4071' }));
      await changePin.execute({
        userId: asId<UserId>('user-1'),
        currentPin: '4071',
        newPin: '8264',
      });

      expect(await ctx.settings.get(SettingKey.ADMIN_PIN_ROTATED)).toBeNull();
    });
  });
});
