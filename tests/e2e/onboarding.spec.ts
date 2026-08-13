import { expect, test } from '@playwright/test';
import {
  launchApp,
  readAdminPin,
  waitForLogin,
  enterPin,
  type LaunchedApp,
} from './support/app.js';

/**
 * Asistente de primera configuracion (docs/07, X-07): aparece una sola vez,
 * solo para el administrador, y no vuelve a aparecer despues de completarlo.
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-onboarding');
  await waitForLogin(launched);
});

test.afterAll(async () => {
  await launched.close();
});

test('el administrador nuevo aterriza en el asistente de bienvenida', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: /Administrador/ }).click();
  await enterPin(window, readAdminPin(launched.dataDir));

  await expect(window.getByText('Bienvenido a BarPOS')).toBeVisible({ timeout: 15_000 });
});

test('completar el asistente lleva al estado del sistema', async () => {
  const { window } = launched;

  await window.getByLabel('Nombre del local').fill('Bar El Aguante');
  await window.getByLabel('Nombre de este puesto').fill('Barra principal');
  await window.getByRole('button', { name: 'Terminar configuracion' }).click();

  await expect(window.getByText('Estado del sistema')).toBeVisible({ timeout: 15_000 });
});

test('cerrar sesion y volver a entrar no muestra otra vez el asistente', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: /Administrador/ }).click();
  await window.getByRole('menuitem', { name: 'Cerrar sesion' }).click();
  await expect(window.getByText('Elegi tu usuario y marca el PIN')).toBeVisible({
    timeout: 10_000,
  });

  await window.getByRole('button', { name: /Administrador/ }).click();
  await enterPin(window, readAdminPin(launched.dataDir));

  await expect(window.getByText('Estado del sistema')).toBeVisible({ timeout: 15_000 });
  await expect(window.getByText('Bienvenido a BarPOS')).toBeHidden();
});
