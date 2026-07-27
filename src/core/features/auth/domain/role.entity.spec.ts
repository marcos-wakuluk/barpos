import { describe, expect, it } from 'vitest';
import { asId, type RoleId } from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError } from '../../../shared/kernel/errors.js';
import { Permission, SystemRole } from './permissions.js';
import { Role } from './role.entity.js';

const id = (v: string): RoleId => asId<RoleId>(v);

describe('Role', () => {
  it('el rol ADMIN puede todo por comodin', () => {
    const admin = Role.system(id('r1'), SystemRole.ADMIN);
    expect(admin.can(Permission.SALE_VOID_ANY)).toBe(true);
    expect(admin.can('permiso.que.todavia.no.existe')).toBe(true);
    expect(admin.isAdmin).toBe(true);
  });

  it('el cajero puede vender pero no cerrar caja ni anular ventas ajenas', () => {
    const cajero = Role.system(id('r3'), SystemRole.CASHIER);
    expect(cajero.can(Permission.SALE_REGISTER)).toBe(true);
    expect(cajero.can(Permission.SALE_VOID_OWN)).toBe(true);
    expect(cajero.can(Permission.SALE_VOID_ANY)).toBe(false);
    expect(cajero.can(Permission.CASH_CLOSE)).toBe(false);
    expect(cajero.can(Permission.REPORT_READ)).toBe(false);
  });

  it('el encargado puede cerrar caja y anular, pero no administrar usuarios', () => {
    const encargado = Role.system(id('r2'), SystemRole.MANAGER);
    expect(encargado.can(Permission.CASH_CLOSE)).toBe(true);
    expect(encargado.can(Permission.SALE_VOID_ANY)).toBe(true);
    expect(encargado.can(Permission.USER_MANAGE)).toBe(false);
    expect(encargado.isAdmin).toBe(false);
  });

  it('normaliza el nombre a mayusculas', () => {
    expect(Role.create({ id: id('r9'), name: '  supervisor ', permissions: [] }).name).toBe(
      'SUPERVISOR',
    );
  });

  it('rechaza un rol sin nombre', () => {
    expect(() => Role.create({ id: id('r9'), name: '   ', permissions: [] })).toThrow(
      BusinessRuleError,
    );
  });

  it('los roles de sistema son inmutables', () => {
    const admin = Role.system(id('r1'), SystemRole.ADMIN);
    expect(() => admin.withPermissions([])).toThrow(/no se modifican/);
  });

  it('un rol propio si admite cambiar permisos, sin mutar el original', () => {
    const original = Role.create({ id: id('r9'), name: 'BARRA', permissions: ['a'] });
    const modificado = original.withPermissions(['b', 'c']);

    expect(original.can('a')).toBe(true);
    expect(modificado.can('a')).toBe(false);
    expect(modificado.can('c')).toBe(true);
  });

  it('sobrevive el viaje por snapshot', () => {
    const original = Role.system(id('r2'), SystemRole.MANAGER);
    const revivido = Role.fromSnapshot(original.toSnapshot());

    expect(revivido.can(Permission.CASH_CLOSE)).toBe(true);
    expect(revivido.isSystem).toBe(true);
    expect(revivido.equals(original)).toBe(true);
  });
});
