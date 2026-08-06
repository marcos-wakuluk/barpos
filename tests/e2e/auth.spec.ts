import { expect, test } from '@playwright/test';
import {
  enterPin,
  launchApp,
  loginAs,
  readAdminPin,
  waitForLogin,
  type LaunchedApp,
} from './support/app.js';

/**
 * Verificacion de punta a punta del modulo de autenticacion.
 *
 * Arranca la aplicacion real contra una instalacion limpia, lee el PIN del
 * administrador del archivo que genera el provisionamiento y opera la UI de
 * verdad. Sin mocks: SQLite real, IPC real, sesion real.
 */
let launched: LaunchedApp;
let adminPin: string;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-auth');
  await waitForLogin(launched);
  adminPin = readAdminPin(launched.dataDir);
});

test.afterAll(async () => {
  await launched.close();
});

test('sin sesion, la aplicacion solo muestra el login', async () => {
  await expect(launched.window.getByText('Elegi tu usuario y marca el PIN')).toBeVisible();
  await expect(launched.window.getByText('Estado del sistema')).toBeHidden();
});

test('el administrador aparece en la lista de usuarios con su rol', async () => {
  // Un solo locator por el nombre accesible del boton: `getByText('ADMIN')` seria
  // ambiguo, porque Playwright busca subcadenas sin distinguir mayusculas y
  // 'Administrador' tambien contiene 'admin'.
  const usuario = launched.window.getByRole('button', { name: /Administrador/ });

  await expect(usuario).toBeVisible();
  await expect(usuario).toContainText('ADMIN');
});

test('un PIN incorrecto no deja entrar y no revela por que', async () => {
  await launched.window.getByRole('button', { name: /Administrador/ }).click();
  await enterPin(launched.window, '999999');

  await expect(launched.window.getByText('Usuario o PIN incorrecto')).toBeVisible({
    timeout: 10_000,
  });
  await expect(launched.window.getByText('Elegi tu usuario y marca el PIN')).toBeVisible();
});

test('con el PIN correcto entra y ve la aplicacion', async () => {
  await enterPin(launched.window, adminPin);

  // Instalacion nueva: aterriza en el asistente de primera configuracion
  // (docs `landing-route.ts`), no en el estado del sistema.
  await expect(launched.window.getByRole('button', { name: /Administrador/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(launched.window.getByText('Bienvenido a BarPOS')).toBeVisible();
});

test('el administrador ve la pantalla de usuarios', async () => {
  await launched.window.getByRole('link', { name: 'Usuarios' }).click();

  await expect(launched.window.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  // `exact` es imprescindible: sin el, 'admin' tambien matchea 'Administrador'
  // y la insignia 'ADMIN'. Ver la nota sobre locators en support/app.ts.
  await expect(launched.window.getByText('admin', { exact: true })).toBeVisible();
});

test('crea un cajero y aparece en la tabla', async () => {
  await launched.window.getByRole('button', { name: 'Nuevo usuario' }).click();

  const modal = launched.window.getByRole('dialog');

  await modal.getByRole('textbox', { name: 'Nombre completo' }).fill('Nicolas Perez');
  await modal.getByRole('textbox', { name: 'Usuario', exact: true }).fill('nico');
  await modal.getByRole('combobox', { name: 'Rol' }).click();
  await launched.window.getByRole('option', { name: 'CASHIER' }).click();
  // Un input de contrasena no expone rol `textbox`: es el caso donde `getByLabel`
  // es la opcion correcta y no un atajo.
  await modal.getByLabel('PIN inicial').fill('4071');
  await modal.getByRole('button', { name: 'Crear usuario' }).click();

  await expect(launched.window.getByRole('cell', { name: 'Nicolas Perez' })).toBeVisible({
    timeout: 10_000,
  });
});

test('cerrar sesion vuelve al login', async () => {
  await launched.window.getByRole('button', { name: /Administrador/ }).click();
  await launched.window.getByRole('menuitem', { name: 'Cerrar sesion' }).click();

  await expect(launched.window.getByText('Elegi tu usuario y marca el PIN')).toBeVisible({
    timeout: 10_000,
  });
});

test('el cajero recien creado puede entrar', async () => {
  // El administrador estaba en /usuarios al cerrar sesion. Un cajero que entra
  // despues no puede aterrizar ahi: es el escenario de cambio de turno.
  await loginAs(launched, 'Nicolas Perez', '4071');

  await expect(launched.window.getByText('No tenes acceso a esta pantalla')).toBeHidden();
});

test('el cajero NO ve la pantalla de usuarios', async () => {
  // El permiso se verifica en el proceso principal; la UI solo evita ofrecer
  // una pantalla que el main va a rechazar igual.
  await expect(launched.window.getByRole('link', { name: 'Usuarios' })).toBeHidden();
});

test('el cajero tampoco puede llamar al canal protegido por IPC', async () => {
  const outcome = await launched.window.evaluate(async () => {
    const scope = globalThis as unknown as {
      barpos: { invoke: (channel: string, payload?: unknown) => Promise<unknown> };
    };
    return (await scope.barpos.invoke('users.list')) as { ok: boolean; error?: { code: string } };
  });

  expect(outcome.ok).toBe(false);
  expect(outcome.error?.code).toBe('AUTH_MISSING_PERMISSION');
});
