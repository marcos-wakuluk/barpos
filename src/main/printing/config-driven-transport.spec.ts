import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '@core/shared/kernel/clock.js';
import { SequentialIdGenerator } from '@core/shared/kernel/id.js';
import type { PrintingConfig } from '@contracts/dto/app-config.dto.js';
import { ConfigDrivenTransport } from './config-driven-transport.js';

const baseConfig = (overrides: Partial<PrintingConfig> = {}): PrintingConfig => ({
  transport: 'none',
  paperWidth: 'MM_58',
  deviceName: '',
  host: '',
  port: 9100,
  copies: 1,
  openDrawer: false,
  ...overrides,
});

/**
 * `ConfigDrivenTransport` no hardcodea un transporte al construirse: elige
 * segun la config vigente en cada `send()`. Estos tests verifican el ruteo
 * sin depender de hardware ni de comandos del SO — el resto del
 * comportamiento de cada transporte ya esta cubierto por su propio spec
 * (`null-file-transport`, `tcp-transport`, `spooler-transport`).
 */
describe('ConfigDrivenTransport', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'barpos-config-driven-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('con transporte "none" cae al archivo nulo (nunca falla, sin hardware)', async () => {
    const transport = new ConfigDrivenTransport(
      () => baseConfig({ transport: 'none' }),
      dir,
      new FixedClock(new Date('2026-01-01T00:00:00Z')),
      new SequentialIdGenerator(),
    );

    await transport.send(Buffer.from('ticket'));

    expect(readdirSync(dir)).toHaveLength(1);
  });

  it('con transporte "file" tambien cae al archivo nulo', async () => {
    const transport = new ConfigDrivenTransport(
      () => baseConfig({ transport: 'file' }),
      dir,
      new FixedClock(new Date('2026-01-01T00:00:00Z')),
      new SequentialIdGenerator(),
    );

    await transport.send(Buffer.from('ticket'));

    expect(readdirSync(dir)).toHaveLength(1);
  });

  it('con transporte "windows-raw" usa el spooler (rechaza si no hay impresora configurada)', async () => {
    const transport = new ConfigDrivenTransport(
      () => baseConfig({ transport: 'windows-raw', deviceName: '' }),
      dir,
      new FixedClock(new Date('2026-01-01T00:00:00Z')),
      new SequentialIdGenerator(),
    );

    await expect(transport.send(Buffer.from('ticket'))).rejects.toThrow(
      'No hay una impresora configurada en Ajustes > Impresion.',
    );
    // No escribio nada en el directorio de archivo nulo: no cayo a ese transporte.
    expect(readdirSync(dir)).toHaveLength(0);
  });

  it('lee la config de nuevo en cada envio (cambiar de transporte no requiere reiniciar la app)', async () => {
    let transport: PrintingConfig['transport'] = 'none';
    const configDriven = new ConfigDrivenTransport(
      () => baseConfig({ transport }),
      dir,
      new FixedClock(new Date('2026-01-01T00:00:00Z')),
      new SequentialIdGenerator(),
    );

    await configDriven.send(Buffer.from('primero'));
    expect(readdirSync(dir)).toHaveLength(1);

    transport = 'windows-raw';
    await expect(configDriven.send(Buffer.from('segundo'))).rejects.toThrow(
      'No hay una impresora configurada',
    );
    // El segundo envio no agrego otro archivo: ya no usa el transporte nulo.
    expect(readdirSync(dir)).toHaveLength(1);
  });
});
