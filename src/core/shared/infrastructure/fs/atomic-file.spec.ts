import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ensureDir, writeFileAtomic } from './atomic-file.js';

describe('writeFileAtomic', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-fs-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('escribe el contenido', () => {
    const file = join(dir, 'a.json');
    writeFileAtomic(file, '{"a":1}');
    expect(readFileSync(file, 'utf8')).toBe('{"a":1}');
  });

  it('crea los directorios intermedios', () => {
    const file = join(dir, 'x', 'y', 'a.txt');
    writeFileAtomic(file, 'hola');
    expect(existsSync(file)).toBe(true);
  });

  it('no deja archivos temporales', () => {
    const file = join(dir, 'a.txt');
    writeFileAtomic(file, '1');
    writeFileAtomic(file, '2');
    expect(readdirSync(dir)).toEqual(['a.txt']);
    expect(readFileSync(file, 'utf8')).toBe('2');
  });

  it('ensureDir es idempotente', () => {
    const sub = join(dir, 'logs');
    ensureDir(sub);
    ensureDir(sub);
    expect(existsSync(sub)).toBe(true);
  });
});
