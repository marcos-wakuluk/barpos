/**
 * Verifica que el binario de Electron este realmente descargado.
 *
 * El paquete `electron` de npm no trae el binario: lo baja su propio script de
 * instalacion. Si esa descarga se interrumpe (proxy, corte de red, `--ignore-scripts`),
 * el paquete queda instalado pero inservible y electron-vite falla con un
 * "Electron uninstall" que no dice nada sobre la causa real.
 *
 * Este guard detecta esa situacion y la repara sin intervencion manual.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

const electronDir = (): string => dirname(require.resolve('electron/package.json'));

const binaryPath = (dir: string): string | null => {
  const pointer = join(dir, 'path.txt');
  if (!existsSync(pointer)) {
    return null;
  }
  const relative = readFileSync(pointer, 'utf8').trim();
  const absolute = join(dir, 'dist', relative);
  return existsSync(absolute) ? absolute : null;
};

const main = (): void => {
  let dir: string;
  try {
    dir = electronDir();
  } catch {
    console.error('[ensure-electron] El paquete electron no esta instalado. Corre `npm install`.');
    process.exit(1);
  }

  const existing = binaryPath(dir);
  if (existing !== null) {
    console.log(`[ensure-electron] OK: ${existing}`);
    return;
  }

  console.warn('[ensure-electron] Binario ausente. Ejecutando la descarga de Electron...');
  try {
    execFileSync(process.execPath, [join(dir, 'install.js')], { stdio: 'inherit', cwd: dir });
  } catch {
    console.error(
      [
        '',
        '[ensure-electron] No se pudo descargar el binario de Electron.',
        '',
        'Causas habituales y como resolverlas:',
        '  1. Proxy o firewall bloqueando github.com',
        '     -> export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"',
        '        y volve a correr `npm run electron:ensure`',
        '  2. Descarga previa corrupta en la cache',
        '     -> rm -rf ~/.cache/electron ~/Library/Caches/electron',
        '  3. Instalacion con --ignore-scripts',
        '     -> npm rebuild electron',
        '',
      ].join('\n'),
    );
    process.exit(1);
  }

  const repaired = binaryPath(dir);
  if (repaired === null) {
    console.error('[ensure-electron] La descarga termino pero el binario sigue sin aparecer.');
    process.exit(1);
  }
  console.log(`[ensure-electron] Reparado: ${repaired}`);
};

main();
