import { closeSync, fsyncSync, mkdirSync, openSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Escritura atomica: archivo temporal + fsync + rename.
 *
 * Un corte de energia a mitad de un `writeFileSync` deja el archivo truncado.
 * Con este patron, o esta el contenido viejo o esta el nuevo: nunca un hibrido.
 * Se usa para config y licencia, donde un archivo corrupto impide arrancar.
 */
export const writeFileAtomic = (filePath: string, contents: string): void => {
  const dir = dirname(filePath);
  mkdirSync(dir, { recursive: true });

  const tmpPath = `${filePath}.${process.pid.toString()}.tmp`;
  writeFileSync(tmpPath, contents, { encoding: 'utf8', mode: 0o600 });

  const fd = openSync(tmpPath, 'r+');
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }

  renameSync(tmpPath, filePath);
};

export const ensureDir = (dir: string): void => {
  mkdirSync(dir, { recursive: true });
};
