import { expect, test } from '@playwright/test';
import { launchApp, loginAs, readAdminPin, waitForLogin, type LaunchedApp } from './support/app.js';

/**
 * Prueba de humo.
 *
 * Arranca la aplicacion real contra un directorio de datos limpio y verifica que
 * arranca, crea la base, aplica las migraciones y responde por IPC. Desde el
 * Sprint 2 el estado del sistema esta detras del login.
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-smoke');
  await waitForLogin(launched);
  await loginAs(launched, 'Administrador', readAdminPin(launched.dataDir));
});

test.afterAll(async () => {
  await launched.close();
});

test('arranca y muestra el estado del sistema', async () => {
  // Instalacion nueva: el administrador aterriza en el asistente de primera
  // configuracion, no en el estado del sistema (docs `landing-route.ts`).
  await launched.window.getByRole('link', { name: 'Estado' }).click();
  await expect(launched.window.getByText('Estado del sistema')).toBeVisible();
  await expect(launched.window.getByText('Integridad OK')).toBeVisible();
});

test('el autodiagnostico de persistencia pasa contra SQLite real', async () => {
  await launched.window.getByRole('button', { name: 'Ejecutar' }).click();
  await expect(launched.window.getByText('Todo en orden')).toBeVisible({ timeout: 30_000 });
});

/**
 * Se verifica el EFECTO del aislamiento, no la configuracion declarada. Que
 * `sandbox: true` este escrito en el codigo no prueba nada; que el renderer no
 * pueda alcanzar Node, si.
 */
test('el renderer no tiene acceso a Node', async () => {
  const exposed = await launched.window.evaluate(() => {
    const scope = globalThis as unknown as {
      barpos?: unknown;
      require?: unknown;
      process?: unknown;
      module?: unknown;
    };

    return {
      hasBridge: typeof scope.barpos === 'object',
      hasRequire: typeof scope.require !== 'undefined',
      hasProcess: typeof scope.process !== 'undefined',
      hasModule: typeof scope.module !== 'undefined',
    };
  });

  expect(exposed.hasBridge).toBe(true);
  expect(exposed.hasRequire).toBe(false);
  expect(exposed.hasProcess).toBe(false);
  expect(exposed.hasModule).toBe(false);
});

test('el puente del preload expone unicamente lo previsto', async () => {
  const keys = await launched.window.evaluate(() => {
    const scope = globalThis as unknown as { barpos: object };
    return Object.keys(scope.barpos).sort();
  });

  expect(keys).toEqual(['invoke', 'onEvent', 'versions']);
});
