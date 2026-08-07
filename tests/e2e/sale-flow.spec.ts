import { expect, test } from '@playwright/test';
import { launchApp, loginAs, readAdminPin, waitForLogin, type LaunchedApp } from './support/app.js';

/**
 * Camino critico del producto (docs/07): un administrador da de alta el
 * catalogo, un cajero abre la caja, cobra una venta y la anula. Arranca la
 * aplicacion real contra SQLite real: si esto no funciona, nada mas importa.
 */
let launched: LaunchedApp;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  launched = await launchApp('barpos-sale-flow');
  await waitForLogin(launched);
  const adminPin = readAdminPin(launched.dataDir);
  await loginAs(launched, 'Administrador', adminPin);
});

test.afterAll(async () => {
  await launched.close();
});

test('el administrador crea una categoria', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Categorias' }).click();

  await window.getByRole('button', { name: 'Nueva categoria' }).click();
  const modal = window.getByRole('dialog');
  await modal.getByRole('textbox', { name: 'Nombre' }).fill('Vinos');
  await modal.getByRole('button', { name: 'Crear categoria' }).click();

  await expect(window.getByRole('cell', { name: 'Vinos' })).toBeVisible({ timeout: 10_000 });
  await expect(modal).toBeHidden({ timeout: 10_000 });
});

test('el administrador crea un producto en esa categoria', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Productos' }).click();

  await window.getByRole('button', { name: 'Nuevo producto' }).click();
  const modal = window.getByRole('dialog');
  await modal.getByRole('textbox', { name: 'Nombre' }).fill('Quilmes');
  await modal.getByRole('combobox', { name: 'Categoria' }).click();
  await window.getByRole('option', { name: 'Vinos' }).click();
  await modal.getByRole('textbox', { name: 'Precio' }).fill('100');
  await modal.getByRole('button', { name: 'Crear producto' }).click();

  await expect(window.getByRole('cell', { name: 'Quilmes' })).toBeVisible({ timeout: 10_000 });
});

test('el administrador crea un cajero', async () => {
  const { window } = launched;
  await window.getByRole('link', { name: 'Usuarios' }).click();
  await window.getByRole('button', { name: 'Nuevo usuario' }).click();

  const modal = window.getByRole('dialog');
  await modal.getByRole('textbox', { name: 'Nombre completo' }).fill('Nicolas Perez');
  await modal.getByRole('textbox', { name: 'Usuario', exact: true }).fill('nico');
  await modal.getByRole('combobox', { name: 'Rol' }).click();
  await window.getByRole('option', { name: 'CASHIER' }).click();
  await modal.getByLabel('PIN inicial').fill('4071');
  await modal.getByRole('button', { name: 'Crear usuario' }).click();

  await expect(window.getByRole('cell', { name: 'Nicolas Perez' })).toBeVisible({
    timeout: 10_000,
  });

  await window.getByRole('button', { name: /Administrador/ }).click();
  await window.getByRole('menuitem', { name: 'Cerrar sesion' }).click();
  await expect(window.getByText('Elegi tu usuario y marca el PIN')).toBeVisible({
    timeout: 10_000,
  });
});

test('el cajero entra y aterriza directo en la pantalla de venta', async () => {
  await loginAs(launched, 'Nicolas Perez', '4071');
  await expect(launched.window.getByText('Abrir caja')).toBeVisible();
});

test('el cajero abre la caja', async () => {
  const { window } = launched;
  await window.getByLabel('Fondo inicial').fill('50');
  await window.getByRole('button', { name: 'Abrir turno' }).click();

  // La grilla arranca mostrando todos los productos, sin filtrar por categoria.
  await expect(window.getByText('QUILMES')).toBeVisible({ timeout: 10_000 });
});

test('elegir una categoria filtra la grilla, y "Todas" la vuelve a mostrar completa', async () => {
  const { window } = launched;

  // "Tragos" (categoria de fabrica) no tiene a Quilmes: filtrar la esconde.
  await window.getByRole('button', { name: 'Tragos' }).click();
  await expect(window.getByText('QUILMES')).toBeHidden();

  await window.getByRole('button', { name: 'Todas' }).click();
  await expect(window.getByText('QUILMES')).toBeVisible();
});

test('cobra una venta de un producto', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: 'Agregar QUILMES' }).click();
  await expect(window.getByText('1 x Quilmes')).toBeVisible();

  await window.getByRole('button', { name: 'Cobrar' }).click();
  const modal = window.getByRole('dialog', { name: 'Cobrar' });
  await modal.getByRole('button', { name: 'Confirmar e imprimir' }).click();

  await expect(window.getByText('Venta #1')).toBeVisible({ timeout: 10_000 });
  // El ticket se vacia despues de cobrar: listo para la proxima venta.
  await expect(window.getByText('1 x Quilmes')).toBeHidden();
});

test('el cajero anula la venta que acaba de cobrar', async () => {
  const { window } = launched;
  await window.getByRole('button', { name: 'Anular' }).click();

  const modal = window.getByRole('dialog');
  await modal.getByLabel('Motivo').fill('Cliente se arrepintio');
  await modal.getByRole('button', { name: 'Confirmar anulacion' }).click();

  await expect(window.getByText(/anulada/)).toBeVisible({ timeout: 10_000 });
  await expect(window.getByRole('button', { name: 'Anular' })).toBeDisabled();
});

test('cancelar la confirmacion de "Vender" no registra nada', async () => {
  const { window } = launched;

  await window.getByRole('button', { name: 'Vender QUILMES' }).click();
  const modal = window.getByRole('dialog', { name: 'Confirmar venta' });
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(modal).toBeHidden();
});

test('"Vender" pide confirmar antes de cobrar, sin pasar por el ticket', async () => {
  const { window } = launched;

  await window.getByRole('button', { name: 'Vender QUILMES' }).click();
  const modal = window.getByRole('dialog', { name: 'Confirmar venta' });
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Confirmar e imprimir' }).click();

  // La anulacion anterior tambien consume un numero de venta (docs/03): la
  // venta original fue #1, la anulacion #2, y esta es la #3.
  await expect(window.getByText('Venta #3')).toBeVisible({ timeout: 10_000 });
  // El modo un-toque no toca el ticket: nunca hubo nada que acumular.
  await expect(window.getByText('1 x Quilmes')).toBeHidden();
});
