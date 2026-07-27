import { describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import { asId } from '@core/shared/kernel/branded-id.js';
import { NoopLogger } from '@core/shared/kernel/logger.js';
import type { IpcChannel } from '@contracts/ipc/contract.js';
import { accessMiddleware } from './access.middleware.js';
import type { IpcContext } from '../ipc-context.js';

const session = (over: Partial<AuthSession> = {}): AuthSession => ({
  userId: asId('u1'),
  siteId: asId('s1'),
  username: 'nico',
  fullName: 'Nicolas Perez',
  roleId: asId('r3'),
  roleName: 'CASHIER',
  permissions: ['sale.register', 'catalog.read'],
  isAdmin: false,
  loginAt: new Date(0),
  mustChangePin: false,
  ...over,
});

const context = (channel: IpcChannel, current: AuthSession | null): IpcContext => ({
  channel,
  requestId: 'req-1',
  startedAt: 0,
  session: current,
  logger: new NoopLogger(),
});

describe('accessMiddleware', () => {
  it('deja pasar un canal publico sin sesion', async () => {
    const next = vi.fn().mockResolvedValue('ok');
    await expect(accessMiddleware(context('auth.login', null), next)).resolves.toBe('ok');
  });

  it('bloquea un canal autenticado sin sesion', async () => {
    const next = vi.fn();
    await expect(accessMiddleware(context('system.diagnostics', null), next)).rejects.toThrow(
      /iniciar sesion/,
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('deja pasar un canal autenticado con sesion', async () => {
    const next = vi.fn().mockResolvedValue('ok');
    await expect(accessMiddleware(context('system.diagnostics', session()), next)).resolves.toBe(
      'ok',
    );
  });

  it('bloquea por permiso faltante', async () => {
    const next = vi.fn();
    await expect(accessMiddleware(context('users.list', session()), next)).rejects.toThrow(
      /No tenes permiso/,
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('deja pasar cuando el permiso esta presente', async () => {
    const next = vi.fn().mockResolvedValue('ok');
    const manager = session({ permissions: ['user.manage'] });

    await expect(accessMiddleware(context('users.list', manager), next)).resolves.toBe('ok');
  });

  it('el administrador pasa por comodin, sin listar el permiso', async () => {
    const next = vi.fn().mockResolvedValue('ok');
    const admin = session({ isAdmin: true, permissions: ['*'] });

    await expect(accessMiddleware(context('users.create', admin), next)).resolves.toBe('ok');
  });

  it('un cajero no llega a la gestion de usuarios ni a los ajustes', async () => {
    const cajero = session();
    for (const channel of ['users.create', 'users.resetPin', 'system.config.update'] as const) {
      await expect(accessMiddleware(context(channel, cajero), vi.fn())).rejects.toThrow();
    }
  });
});
