import { beforeEach, describe, expect, it } from 'vitest';
import { asId, type UserId } from '../../../../shared/kernel/branded-id.js';
import { isErr, isOk, unwrap } from '../../../../shared/kernel/result.js';
import { AuditAction } from '../../../audit/domain/audit-entry.js';
import { buildAuthContext, buildUser, ROLE_IDS } from '../../testing/auth.fixtures.js';
import type { AuthSession } from '../auth-session.js';
import { CreateUserUseCase } from './create-user.usecase.js';
import { ListRolesUseCase } from './list-roles.usecase.js';
import { ListUsersUseCase } from './list-users.usecase.js';
import { ResetPinUseCase } from './reset-pin.usecase.js';
import { UpdateUserUseCase } from './update-user.usecase.js';

type Context = ReturnType<typeof buildAuthContext>;

const ADMIN_SESSION: AuthSession = {
  userId: asId<UserId>('admin-1'),
  siteId: asId('site-1'),
  username: 'admin',
  fullName: 'Administrador',
  roleId: ROLE_IDS.admin,
  roleName: 'ADMIN',
  permissions: ['*'],
  isAdmin: true,
  loginAt: new Date('2026-07-27T23:00:00Z'),
  mustChangePin: false,
};

describe('CreateUserUseCase', () => {
  let ctx: Context;
  let create: CreateUserUseCase;

  beforeEach(() => {
    ctx = buildAuthContext();
    create = new CreateUserUseCase(ctx);
  });

  type CreateInput = Parameters<CreateUserUseCase['execute']>[0];
  const input = (over: Partial<CreateInput> = {}): CreateInput => ({
    actor: ADMIN_SESSION,
    fullName: 'Sofia Gomez',
    username: 'sofi',
    pin: '4071',
    roleId: ROLE_IDS.cashier,
    ...over,
  });

  it('crea el usuario y lo devuelve sin datos sensibles', async () => {
    const summary = unwrap(await create.execute(input()));

    expect(summary.username).toBe('sofi');
    expect(summary.roleName).toBe('CASHIER');
    expect(summary.isActive).toBe(true);
    expect(JSON.stringify(summary)).not.toContain('4071');
    expect(Object.keys(summary)).not.toContain('pinHash');
  });

  it('persiste el PIN hasheado, nunca en claro', async () => {
    await create.execute(input());
    const [user] = [...ctx.users.items.values()];

    expect(user?.pinHash).not.toBe('4071');
    expect(user?.pinHash).toContain('fake$');
  });

  it('rechaza un usuario duplicado', async () => {
    await create.execute(input());
    const result = await create.execute(input({ fullName: 'Otra Sofia' }));

    expect(isErr(result) && result.error.code).toBe('AUTH_USERNAME_TAKEN');
  });

  it('normaliza el usuario antes de comparar duplicados', async () => {
    await create.execute(input());
    const result = await create.execute(input({ username: '  SOFI ' }));

    expect(isErr(result)).toBe(true);
  });

  it('rechaza un rol inexistente', async () => {
    const result = await create.execute(input({ roleId: asId('role-fantasma') }));
    expect(isErr(result) && result.error.code).toBe('AUTH_ROLE_NOT_FOUND');
  });

  it('a un administrador nuevo le exige PIN de 6 digitos', async () => {
    await expect(
      create.execute(input({ username: 'admin2', roleId: ROLE_IDS.admin, pin: '4071' })),
    ).rejects.toThrow(/entre 6 y 6/);
  });

  it('rechaza un PIN trivial', async () => {
    await expect(create.execute(input({ pin: '1234' }))).rejects.toThrow(/secuencia/);
  });

  it('deja rastro en auditoria de quien lo creo', async () => {
    await create.execute(input());
    const entry = ctx.audit.entries.find((e) => e.action === AuditAction.USER_CREATED);

    expect(entry?.metadata).toMatchObject({ username: 'sofi', by: 'admin' });
  });
});

describe('UpdateUserUseCase', () => {
  let ctx: Context;
  let update: UpdateUserUseCase;

  beforeEach(() => {
    ctx = buildAuthContext();
    ctx.users.seed(buildUser({ username: 'nico' }));
    update = new UpdateUserUseCase(ctx);
  });

  it('renombra', async () => {
    const summary = unwrap(
      await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('user-1'),
        fullName: 'Nicolas Perez Gomez',
      }),
    );
    expect(summary.fullName).toBe('Nicolas Perez Gomez');
  });

  it('cambia el rol', async () => {
    const summary = unwrap(
      await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('user-1'),
        roleId: ROLE_IDS.manager,
      }),
    );
    expect(summary.roleName).toBe('MANAGER');
  });

  it('desactiva y desbloquea', async () => {
    const user = ctx.users.items.get('user-1');
    for (let i = 0; i < 5; i += 1) {
      user?.registerFailedLogin(new Date());
    }

    const summary = unwrap(
      await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('user-1'),
        unlock: true,
      }),
    );
    expect(summary.isLocked).toBe(false);
  });

  it('rechaza un usuario inexistente', async () => {
    const result = await update.execute({
      actor: ADMIN_SESSION,
      userId: asId<UserId>('fantasma'),
      fullName: 'X',
    });
    expect(isErr(result) && result.error.code).toBe('AUTH_USER_NOT_FOUND');
  });

  describe('proteccion del ultimo administrador', () => {
    beforeEach(() => {
      ctx.users.items.clear();
      ctx.users.seed(buildUser({ id: 'admin-1', username: 'admin', roleId: ROLE_IDS.admin }));
      ctx.users.activeAdmins = 1;
    });

    it('no se puede desactivar al unico administrador activo', async () => {
      const result = await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('admin-1'),
        isActive: false,
      });

      expect(isErr(result) && result.error.code).toBe('AUTH_LAST_ADMIN');
    });

    it('tampoco se le puede quitar el rol de administrador', async () => {
      const result = await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('admin-1'),
        roleId: ROLE_IDS.cashier,
      });

      expect(isErr(result) && result.error.code).toBe('AUTH_LAST_ADMIN');
    });

    it('con dos administradores activos si se permite', async () => {
      ctx.users.activeAdmins = 2;
      const result = await update.execute({
        actor: ADMIN_SESSION,
        userId: asId<UserId>('admin-1'),
        isActive: false,
      });

      expect(isOk(result)).toBe(true);
    });
  });
});

describe('ResetPinUseCase', () => {
  it('asigna un PIN nuevo y desbloquea la cuenta', async () => {
    const ctx = buildAuthContext();
    ctx.users.seed(buildUser({ username: 'nico' }));
    const user = ctx.users.items.get('user-1');
    for (let i = 0; i < 5; i += 1) {
      user?.registerFailedLogin(new Date('2026-07-27T23:00:00Z'));
    }

    const result = await new ResetPinUseCase(ctx).execute({
      actor: ADMIN_SESSION,
      userId: asId<UserId>('user-1'),
      newPin: '8264',
    });

    expect(isOk(result)).toBe(true);
    expect(ctx.users.items.get('user-1')?.pinHash).toBe('fake$8264');
    expect(ctx.users.items.get('user-1')?.failedLogins).toBe(0);
  });

  it('audita que lo hizo otro usuario', async () => {
    const ctx = buildAuthContext();
    ctx.users.seed(buildUser({ username: 'nico' }));

    await new ResetPinUseCase(ctx).execute({
      actor: ADMIN_SESSION,
      userId: asId<UserId>('user-1'),
      newPin: '8264',
    });

    const entry = ctx.audit.entries.find((e) => e.action === AuditAction.USER_PIN_CHANGED);
    expect(entry?.metadata).toMatchObject({ by: 'admin', self: false });
  });
});

describe('consultas', () => {
  it('lista usuarios con el nombre del rol resuelto', async () => {
    const ctx = buildAuthContext();
    ctx.users.seed(
      buildUser({ id: 'u1', username: 'nico' }),
      buildUser({ id: 'u2', username: 'sofi', roleId: ROLE_IDS.manager }),
    );

    const users = unwrap(
      await new ListUsersUseCase(ctx.users, ctx.roles, ctx.clock, ctx.siteId).execute(),
    );

    expect(users).toHaveLength(2);
    expect(users.map((u) => u.roleName).sort()).toEqual(['CASHIER', 'MANAGER']);
  });

  it('lista los roles del sistema', async () => {
    const ctx = buildAuthContext();
    const roles = unwrap(await new ListRolesUseCase(ctx.roles).execute());

    expect(roles.map((r) => r.name).sort()).toEqual(['ADMIN', 'BARMAN', 'CASHIER', 'MANAGER']);
    expect(roles.find((r) => r.name === 'ADMIN')?.isAdmin).toBe(true);
    expect(roles.every((r) => r.isSystem)).toBe(true);
  });
});
