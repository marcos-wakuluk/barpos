import { expect, test } from '@playwright/test';
import { launchApp, loginAs, readAdminPin, waitForLogin, type LaunchedApp } from './support/app.js';

/**
 * Plantilla de ticket, vista previa simulada (sin hardware) y cola de
 * impresion con el transporte nulo/archivo (ADR-008).
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-printing');
  await waitForLogin(launched);
  const adminPin = readAdminPin(launched.dataDir);
  await loginAs(launched, 'Administrador', adminPin);
});

test.afterAll(async () => {
  await launched.close();
});

test('la vista previa muestra el ticket sin necesitar una impresora', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Impresion' }).click();

  await expect(window.getByText('Producto de prueba', { exact: false })).toBeVisible({
    timeout: 10_000,
  });
});

test('guarda cambios en la plantilla', async () => {
  const { window } = launched;
  await window.getByLabel('Nombre').fill('Ticket de la barra');
  await window.getByRole('button', { name: 'Guardar cambios' }).click();

  await window.getByRole('button', { name: 'Actualizar' }).click();
  await expect(window.getByText('Producto de prueba', { exact: false })).toBeVisible({
    timeout: 10_000,
  });
});

test('un ticket de prueba se encola y termina impreso', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: 'Imprimir de prueba' }).click();

  await expect(window.getByText('Encolado')).toBeVisible({ timeout: 10_000 });

  // El watcher de la cola procesa cada 5s con el transporte nulo/archivo, que
  // nunca falla: hay que darle tiempo real, no solo esperar un evento de UI.
  // `count()` no espera: justo despues de recargar la lista todavia no llego.
  // Se le da a cada intento tiempo para pintarla antes de volver a recargar.
  await expect(async () => {
    await window.reload();
    await window.getByRole('link', { name: 'Impresion' }).click();
    await expect(window.getByText('Impreso').first()).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
});
