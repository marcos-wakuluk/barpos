import { expect, test } from '@playwright/test';
import { launchApp, loginAs, readAdminPin, waitForLogin, type LaunchedApp } from './support/app.js';

/**
 * Ciclo completo de caja: apertura, corte X (sin cerrar) y cierre con
 * arqueo ciego. El administrador tiene todos los permisos por el comodin, asi
 * que alcanza una sola sesion para probar el camino entero.
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-cash-close');
  await waitForLogin(launched);
  const adminPin = readAdminPin(launched.dataDir);
  await loginAs(launched, 'Administrador', adminPin);
});

test.afterAll(async () => {
  await launched.close();
});

test('abre la caja con un fondo inicial', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Venta' }).click();

  await window.getByLabel('Fondo inicial').fill('500');
  await window.getByRole('button', { name: 'Abrir turno' }).click();

  await expect(window.getByText('Toca un producto para agregarlo')).toBeVisible({
    timeout: 10_000,
  });
});

test('el corte X informa el efectivo esperado sin cerrar el turno', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Caja' }).click();

  await window.getByRole('button', { name: 'Consultar' }).click();
  await expect(window.getByText(/Efectivo en el cajon ahora mismo/)).toBeVisible({
    timeout: 10_000,
  });

  // El turno sigue abierto: la insignia lo confirma.
  await expect(window.getByText('Abierta')).toBeVisible();
});

test('cierra la caja con arqueo ciego y sin diferencia', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: 'Cerrar caja' }).click();

  const modal = window.getByRole('dialog');
  await modal.getByLabel('Efectivo contado').fill('500');
  await modal.getByRole('button', { name: 'Cerrar turno' }).click();

  await expect(window.getByText('Turno cerrado')).toBeVisible({ timeout: 10_000 });
});

test('cerrar la caja deja un backup automatico verificado', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Backups' }).click();

  await expect(window.getByRole('cell', { name: 'Automatico' })).toBeVisible({ timeout: 10_000 });
  await expect(window.getByText('Verificado')).toBeVisible();
});

test('sin turno abierto, la pantalla de venta vuelve a pedir abrir caja', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Venta' }).click();
  await expect(window.getByText('Abrir caja')).toBeVisible({ timeout: 10_000 });
});
