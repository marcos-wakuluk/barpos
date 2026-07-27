import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS } from '../../core/features/auth/domain/permissions.js';
import { PermissionSchema } from '../dto/auth.dto.js';
import { ipcContract, IPC_CHANNELS } from './contract.js';

/**
 * El contrato es la frontera de seguridad: estos tests verifican que no se
 * pueda agregar un canal sin declarar su acceso, y que la lista de permisos del
 * cable no se desincronice de la del dominio.
 */
describe('contrato IPC', () => {
  it('todo canal declara un nivel de acceso valido', () => {
    // El tipo ya obliga a declararlo; esto verifica que el valor sea uno de los
    // tres previstos y no algo inventado con un cast.
    const invalidos = IPC_CHANNELS.filter(
      (channel) =>
        !['public', 'authenticated', 'permission'].includes(ipcContract[channel].access.kind),
    );
    expect(invalidos).toEqual([]);
  });

  it('solo son publicos los canales que la UI necesita antes de loguearse', () => {
    const publicos = IPC_CHANNELS.filter((c) => ipcContract[c].access.kind === 'public');

    expect([...publicos].sort()).toEqual([
      'auth.login',
      'auth.loginCandidates',
      'auth.session',
      'system.config.get',
    ]);
  });

  it('toda la administracion de usuarios exige el permiso user.manage', () => {
    for (const channel of [
      'users.list',
      'users.create',
      'users.update',
      'users.resetPin',
      'roles.list',
    ] as const) {
      const { access } = ipcContract[channel];
      expect(access).toEqual({ kind: 'permission', permission: 'user.manage' });
    }
  });

  it('los ajustes exigen settings.manage', () => {
    for (const channel of [
      'system.config.update',
      'system.selfTest',
      'system.openLogsFolder',
    ] as const) {
      expect(ipcContract[channel].access).toEqual({
        kind: 'permission',
        permission: 'settings.manage',
      });
    }
  });

  it('los permisos del cable y los del dominio son exactamente los mismos', () => {
    // Si divergen, un canal podria exigir un permiso que ningun rol otorga:
    // quedaria inalcanzable para todos y nadie se enteraria hasta produccion.
    expect([...PermissionSchema.options].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it('todo permiso exigido por un canal existe en el dominio', () => {
    const exigidos = IPC_CHANNELS.map((c) => ipcContract[c].access)
      .filter((a) => a.kind === 'permission')
      .map((a) => a.permission);

    for (const permission of exigidos) {
      expect(ALL_PERMISSIONS).toContain(permission);
    }
  });

  it('no hay canales duplicados', () => {
    expect(new Set(IPC_CHANNELS).size).toBe(IPC_CHANNELS.length);
  });
});
