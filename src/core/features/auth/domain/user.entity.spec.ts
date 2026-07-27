import { describe, expect, it } from 'vitest';
import { asId, type RoleId, type SiteId, type UserId } from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError } from '../../../shared/kernel/errors.js';
import { User } from './user.entity.js';

const NOW = new Date('2026-07-27T23:00:00Z');

const build = (overrides: Partial<Parameters<typeof User.create>[0]> = {}): User =>
  User.create({
    id: asId<UserId>('u1'),
    siteId: asId<SiteId>('s1'),
    fullName: 'Nicolas Perez',
    username: 'nico',
    pinHash: 'v1$scrypt$...',
    roleId: asId<RoleId>('r3'),
    ...overrides,
  });

describe('User · creacion', () => {
  it('nace activo y sin intentos fallidos', () => {
    const user = build();
    expect(user.isActive).toBe(true);
    expect(user.failedLogins).toBe(0);
    expect(user.lockedUntil).toBeNull();
    expect(user.lastLoginAt).toBeNull();
  });

  it('normaliza el usuario a minusculas y recorta el nombre', () => {
    const user = build({ username: '  NICO  ', fullName: '  Nicolas  ' });
    expect(user.username).toBe('nico');
    expect(user.fullName).toBe('Nicolas');
  });

  it.each([['ab'], ['con espacio'], ['acento_ñ'], ['x'.repeat(33)]])(
    'rechaza el usuario "%s"',
    (username) => {
      expect(() => build({ username })).toThrow(BusinessRuleError);
    },
  );

  it('rechaza un nombre completo vacio', () => {
    expect(() => build({ fullName: '   ' })).toThrow(BusinessRuleError);
  });
});

describe('User · bloqueo progresivo', () => {
  it('los primeros cuatro fallos no bloquean', () => {
    const user = build();
    for (let i = 0; i < 4; i += 1) {
      expect(user.registerFailedLogin(NOW)).toBeNull();
    }
    expect(user.isLockedAt(NOW)).toBe(false);
    expect(user.failedLogins).toBe(4);
  });

  it('el quinto fallo bloquea 5 segundos', () => {
    const user = build();
    let until: Date | null = null;
    for (let i = 0; i < 5; i += 1) {
      until = user.registerFailedLogin(NOW);
    }
    expect(until?.getTime()).toBe(NOW.getTime() + 5_000);
    expect(user.isLockedAt(NOW)).toBe(true);
  });

  it('la duracion escala en cada tanda de cinco fallos', () => {
    const user = build();
    const duraciones: number[] = [];

    for (let i = 1; i <= 20; i += 1) {
      const until = user.registerFailedLogin(NOW);
      if (until !== null) {
        duraciones.push(until.getTime() - NOW.getTime());
      }
    }

    expect(duraciones).toEqual([5_000, 30_000, 300_000, 900_000]);
  });

  it('la escalada tiene tope: no crece para siempre', () => {
    const user = build();
    let ultima = 0;
    for (let i = 1; i <= 40; i += 1) {
      const until = user.registerFailedLogin(NOW);
      if (until !== null) {
        ultima = until.getTime() - NOW.getTime();
      }
    }
    expect(ultima).toBe(900_000);
  });

  it('el bloqueo expira solo con el paso del tiempo', () => {
    const user = build();
    for (let i = 0; i < 5; i += 1) {
      user.registerFailedLogin(NOW);
    }
    expect(user.isLockedAt(new Date(NOW.getTime() + 4_999))).toBe(true);
    expect(user.isLockedAt(new Date(NOW.getTime() + 5_001))).toBe(false);
  });

  it('emite un evento de dominio al bloquearse', () => {
    const user = build();
    for (let i = 0; i < 5; i += 1) {
      user.registerFailedLogin(NOW);
    }
    const events = user.pullEvents();
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe('UserLocked');
  });

  it('un login exitoso limpia el contador y el bloqueo', () => {
    const user = build();
    for (let i = 0; i < 7; i += 1) {
      user.registerFailedLogin(NOW);
    }
    user.registerSuccessfulLogin(NOW);

    expect(user.failedLogins).toBe(0);
    expect(user.lockedUntil).toBeNull();
    expect(user.lastLoginAt).toEqual(NOW);
  });

  it('un administrador puede desbloquear a mano', () => {
    const user = build();
    for (let i = 0; i < 5; i += 1) {
      user.registerFailedLogin(NOW);
    }
    user.unlock();
    expect(user.isLockedAt(NOW)).toBe(false);
  });
});

describe('User · ciclo de vida', () => {
  it('cambiar el PIN limpia intentos y bloqueo, y deja rastro', () => {
    const user = build();
    for (let i = 0; i < 5; i += 1) {
      user.registerFailedLogin(NOW);
    }
    user.pullEvents();

    user.changePin('v1$scrypt$nuevo', NOW);

    expect(user.pinHash).toBe('v1$scrypt$nuevo');
    expect(user.isLockedAt(NOW)).toBe(false);
    expect(user.pullEvents().map((e) => e.eventType)).toEqual(['UserPinChanged']);
  });

  it('desactivar limpia el estado de bloqueo', () => {
    const user = build();
    user.registerFailedLogin(NOW);
    user.deactivate();

    expect(user.isActive).toBe(false);
    expect(user.failedLogins).toBe(0);
    user.activate();
    expect(user.isActive).toBe(true);
  });

  it('rechaza renombrar a vacio', () => {
    expect(() => build().rename('  ')).toThrow(BusinessRuleError);
  });

  it('sobrevive el viaje por snapshot', () => {
    const user = build();
    user.registerSuccessfulLogin(NOW);
    const revivido = User.fromSnapshot(user.toSnapshot());

    expect(revivido.toSnapshot()).toEqual(user.toSnapshot());
    expect(revivido.equals(user)).toBe(true);
  });

  it('el snapshot no arrastra eventos pendientes', () => {
    const user = build();
    user.registerSuccessfulLogin(NOW);
    expect(user.hasPendingEvents).toBe(true);
    expect(Object.keys(user.toSnapshot())).not.toContain('events');
  });
});
