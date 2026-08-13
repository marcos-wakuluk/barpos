import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

/**
 * SOBRE LOS LOCATORS
 *
 * `getByText('x')` busca **subcadenas** y **no distingue mayusculas**. En una
 * pantalla con usuarios y roles eso explota: 'admin' matchea 'Administrador',
 * 'admin' y la insignia 'ADMIN' a la vez, y Playwright falla por ambiguedad.
 *
 * Regla para este proyecto, en orden de preferencia:
 *   1. Por rol y nombre accesible: `getByRole('button', { name: /Administrador/ })`.
 *   2. Por rol de tabla: `getByRole('cell', { name: 'Nicolas Perez' })`.
 *   3. `getByText(..., { exact: true })` o `getByLabel(...)` cuando de verdad no
 *      hay rol util. El caso tipico es un campo de contrasena: un
 *      `<input type="password">` no expone rol `textbox`.
 *
 * Cuidado tambien con `getByLabel` en componentes compuestos: Mantine asocia el
 * mismo label al `combobox` y al `listbox` de un `Select`, asi que resuelve a dos
 * elementos. `getByRole('combobox', { name: 'Rol' })` es inequivoco.
 *
 * Cuando hay un modal abierto, conviene acotar la busqueda con
 * `window.getByRole('dialog')`: reduce la ambiguedad y expresa la intencion.
 *
 * Ademas de evitar ambiguedades, los locators por rol verifican de paso que la
 * interfaz sea accesible.
 */

/**
 * Arranque compartido de la aplicacion para los tests E2E.
 *
 * Captura stderr del proceso principal y la consola del renderer. Sin eso, un
 * fallo de arranque se manifiesta como un timeout esperando un texto, que no
 * dice absolutamente nada sobre la causa real.
 */
export interface LaunchedApp {
  readonly app: ElectronApplication;
  readonly window: Page;
  readonly dataDir: string;
  /** Todo lo que la aplicacion escribio. Se adjunta a los fallos. */
  readonly logs: () => string;
  readonly close: () => Promise<void>;
}

const cleanEnv = (extra: Record<string, string>): Record<string, string> => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  ),
  ...extra,
});

export const launchApp = async (prefix: string): Promise<LaunchedApp> => {
  const dataDir = mkdtempSync(join(tmpdir(), `${prefix}-`));
  const captured: string[] = [];

  const app = await electron.launch({
    args: ['.'],
    env: cleanEnv({ BARPOS_DATA_DIR: dataDir, NODE_ENV: 'test' }),
  });

  app.process().stderr?.on('data', (chunk: Buffer) => {
    captured.push(`[main] ${chunk.toString().trim()}`);
  });

  const window = await app.firstWindow();
  window.on('console', (message) => {
    captured.push(`[renderer:${message.type()}] ${message.text()}`);
  });
  window.on('pageerror', (error) => {
    captured.push(`[renderer:error] ${error.message}`);
  });

  return {
    app,
    window,
    dataDir,
    logs: () => (captured.length === 0 ? '(sin salida)' : captured.join('\n')),
    close: async () => {
      // Se espera a que el proceso muera de verdad antes de seguir: si el
      // siguiente spec arranca sobre un proceso agonizante, el fallo aparece
      // mucho despues y en otro lado.
      await app.close().catch(() => undefined);
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
};

/**
 * Espera a que aparezca la pantalla de login y falla con contexto util.
 *
 * Si `out/` quedo desactualizado o el arranque exploto, el sintoma seria un
 * timeout mudo. Aca se adjunta lo que la aplicacion llego a decir.
 */
export const waitForLogin = async (launched: LaunchedApp): Promise<void> => {
  try {
    await launched.window.getByText('Elegi tu usuario').waitFor({ timeout: 30_000 });
  } catch (error) {
    throw new Error(
      [
        'La pantalla de login nunca aparecio.',
        'Verifica que `out/` este construido con la version actual (`npm run build`).',
        '',
        'Salida de la aplicacion:',
        launched.logs(),
      ].join('\n'),
      { cause: error },
    );
  }
};

/** El provisionamiento escribe el PIN inicial una unica vez, en texto plano. */
export const readAdminPin = (dataDir: string): string => {
  const contents = readFileSync(join(dataDir, 'PRIMER-ACCESO.txt'), 'utf8');
  const match = /PIN:\s*(\d{6})/.exec(contents);
  if (match?.[1] === undefined) {
    throw new Error(`No se encontro el PIN inicial en:\n${contents}`);
  }
  return match[1];
};

export const enterPin = async (window: Page, pin: string): Promise<void> => {
  for (const digit of pin) {
    await window.getByRole('button', { name: digit, exact: true }).click();
  }
  await window.getByRole('button', { name: 'Entrar' }).click();
};

/**
 * Inicia sesion y espera a estar dentro.
 *
 * Si no entra, el error dice POR QUE: si el login rechazo las credenciales, ese
 * mensaje esta en pantalla. Un timeout pelado esperando el destino obligaria a
 * adivinar entre "PIN incorrecto", "la pantalla no cargo" y "el selector cambio".
 */
export const loginAs = async (
  launched: LaunchedApp,
  fullName: string,
  pin: string,
): Promise<void> => {
  const { window } = launched;

  await window.getByRole('button', { name: new RegExp(fullName) }).click();
  await enterPin(window, pin);

  // No se espera un texto de pantalla puntual: distintos roles aterrizan en
  // distintas pantallas (docs `landing-route.ts`). Lo unico universal es el
  // shell logueado: el nombre del usuario en el menu de sesion.
  const landed = window.getByRole('button', { name: new RegExp(fullName) });
  const rejected = window.getByText(/Usuario o PIN incorrecto|bloqueada|desactivada/);

  try {
    await Promise.race([
      landed.waitFor({ timeout: 30_000 }),
      rejected.waitFor({ timeout: 30_000 }),
    ]);
  } catch (error) {
    throw new Error(
      [`No se pudo iniciar sesion como "${fullName}".`, '', await describeScreen(launched)].join(
        '\n',
      ),
      { cause: error },
    );
  }

  if (await rejected.isVisible()) {
    throw new Error(
      [
        `El login rechazo las credenciales de "${fullName}".`,
        `Mensaje en pantalla: ${await rejected.innerText()}`,
        '',
        await describeScreen(launched),
      ].join('\n'),
    );
  }
};

/**
 * Invoca un canal IPC directamente desde el renderer de la app lanzada.
 *
 * Sirve para ejercitar canales cuya UI esta oculta detras de un feature flag
 * (ver `feature-flags.ts`) sin dejar de probar el backend real.
 */
export const invokeIpc = async (
  launched: LaunchedApp,
  channel: string,
  payload?: unknown,
): Promise<{ ok: boolean; data?: unknown; error?: { code: string; message?: string } }> =>
  launched.window.evaluate(
    async ({ channel: ch, payload: input }) => {
      const scope = globalThis as unknown as {
        barpos: { invoke: (channel: string, payload?: unknown) => Promise<unknown> };
      };
      return scope.barpos.invoke(ch, input) as Promise<{
        ok: boolean;
        data?: unknown;
        error?: { code: string; message?: string };
      }>;
    },
    { channel, payload },
  );

/** Foto del estado actual para adjuntar a un fallo. */
const describeScreen = async (launched: LaunchedApp): Promise<string> => {
  const visible = await launched.window
    .locator('body')
    .innerText()
    .catch(() => '(no se pudo leer la pantalla)');

  return [
    'Texto visible:',
    visible.split('\n').filter(Boolean).slice(0, 30).join(' | '),
    '',
    'Salida de la aplicacion:',
    launched.logs(),
  ].join('\n');
};
