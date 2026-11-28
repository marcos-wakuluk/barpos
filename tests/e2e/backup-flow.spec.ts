import { expect, test } from '@playwright/test';
import { launchApp, loginAs, readAdminPin, waitForLogin, type LaunchedApp } from './support/app.js';

/**
 * Backup real contra SQLite real: checkpoint, copia de archivo, checksum y
 * verificacion de integridad (docs/07, X-01).
 *
 * La restauracion no se prueba aca: dispara `app.relaunch()` y mata el
 * proceso que Playwright esta controlando, lo que la vuelve una fuente de
 * flakiness en CI sin agregar cobertura real — la logica de archivado y
 * restauracion ya esta verificada con archivos temporales reales en
 * `RestoreBackupUseCase.spec.ts`.
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-backup-flow');
  await waitForLogin(launched);
  const adminPin = readAdminPin(launched.dataDir);
  await loginAs(launched, 'Administrador', adminPin);
});

test.afterAll(async () => {
  await launched.close();
});

test('crea un backup y queda verificado', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Backups' }).click();

  await window.getByRole('button', { name: 'Hacer backup ahora' }).click();

  await expect(window.getByText('Verificado')).toBeVisible({ timeout: 15_000 });
});

test('el boton de restaurar esta disponible para un backup verificado', async () => {
  await expect(launched.window.getByRole('button', { name: 'Restaurar' })).toBeEnabled();
});

// La limpieza corre sola despues de cada backup automatico, y ahi un error solo
// queda en el log: por eso se la prueba aca contra la base real.
test('la limpieza de backups viejos funciona y conserva el unico que hay', async () => {
  const outcome = await launched.window.evaluate(async () => {
    const scope = globalThis as unknown as {
      barpos: { invoke: (channel: string, payload?: unknown) => Promise<unknown> };
    };
    return (await scope.barpos.invoke('backups.prune')) as {
      ok: boolean;
      data?: { deletedCount: number };
    };
  });

  expect(outcome.ok).toBe(true);
  expect(outcome.data?.deletedCount).toBe(0);
});
