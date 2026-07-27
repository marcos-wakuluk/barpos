import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfigStore } from './config-store.js';

describe('ConfigStore', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-cfg-'));
    file = join(dir, 'config.json');
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('crea el archivo con defaults si no existe', () => {
    const store = new ConfigStore(file);
    expect(store.get().operations.dayCutoffHour).toBe(6);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ version: 1 });
  });

  it('persiste y relee', () => {
    new ConfigStore(file).update({ device: { name: 'Barra VIP' } });
    expect(new ConfigStore(file).get().device.name).toBe('Barra VIP');
  });

  it('mezcla en profundidad sin pisar hermanos', () => {
    const store = new ConfigStore(file);
    store.update({ printing: { paperWidth: 'MM_80' } });
    expect(store.get().printing.paperWidth).toBe('MM_80');
    expect(store.get().printing.port).toBe(9100);
  });

  it('rechaza un parche invalido sin romper el estado en memoria', () => {
    const store = new ConfigStore(file);
    expect(() => store.update({ operations: { dayCutoffHour: 99 } })).toThrow();
    expect(store.get().operations.dayCutoffHour).toBe(6);
  });

  it('un archivo corrupto no impide arrancar', () => {
    writeFileSync(file, '{ esto no es json');
    expect(new ConfigStore(file).get().version).toBe(1);
  });

  it('un archivo con tipos invalidos cae a defaults', () => {
    writeFileSync(file, JSON.stringify({ operations: { dayCutoffHour: 'seis' } }));
    expect(new ConfigStore(file).get().operations.dayCutoffHour).toBe(6);
  });

  it('reset vuelve a los defaults', () => {
    const store = new ConfigStore(file);
    store.update({ device: { name: 'X' } });
    expect(store.reset().device.name).toBe('Barra 1');
  });
});
