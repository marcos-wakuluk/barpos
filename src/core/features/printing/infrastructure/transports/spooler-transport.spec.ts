import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { SpoolerTransport, type SpoolerRunner } from './spooler-transport.js';

class FakeRunner implements SpoolerRunner {
  fileCalls: { command: string; args: readonly string[] }[] = [];
  fail = false;
  /** Contenido del script de PowerShell tal cual estaba en disco al invocarlo. */
  capturedScript: string | null = null;

  async runFile(command: string, args: readonly string[]): Promise<void> {
    this.fileCalls.push({ command, args });
    if (command === 'powershell.exe') {
      const scriptIndex = args.indexOf('-File');
      const scriptPath = scriptIndex >= 0 ? args[scriptIndex + 1] : undefined;
      this.capturedScript = scriptPath === undefined ? null : await readFile(scriptPath, 'utf8');
    }
    if (this.fail) {
      throw new Error('el comando fallo');
    }
  }
}

describe('SpoolerTransport', () => {
  it('en Windows corre un script de PowerShell que habla con winspool.drv', async () => {
    const runner = new FakeRunner();
    const transport = new SpoolerTransport({
      printerName: 'HPRT TP80C',
      platform: 'win32',
      runner,
      tempDir: tmpdir(),
    });

    await transport.send(Buffer.from([0x1b, 0x40]));

    expect(runner.fileCalls).toHaveLength(1);
    expect(runner.fileCalls[0]?.command).toBe('powershell.exe');
    expect(runner.fileCalls[0]?.args).toEqual(
      expect.arrayContaining(['-NonInteractive', '-File', expect.any(String)]),
    );
    // No usa el comando PRINT de MS-DOS (se quedaba colgado sin consola):
    // manda los bytes crudos via la API del spooler.
    expect(runner.capturedScript).toContain('winspool.drv');
    expect(runner.capturedScript).toContain('WritePrinter');
    expect(runner.capturedScript).toContain("'HPRT TP80C'");
  });

  it('escapa las comillas simples del nombre de la impresora en el script', async () => {
    const runner = new FakeRunner();
    const transport = new SpoolerTransport({
      printerName: "Bar O'Higgins",
      platform: 'win32',
      runner,
      tempDir: tmpdir(),
    });

    await transport.send(Buffer.from([0x1b, 0x40]));

    expect(runner.capturedScript).toContain("Bar O''Higgins");
  });

  it('en macOS/Linux manda el archivo por CUPS en modo raw', async () => {
    const runner = new FakeRunner();
    const transport = new SpoolerTransport({
      printerName: 'HPRT TP80C',
      platform: 'darwin',
      runner,
      tempDir: tmpdir(),
    });

    await transport.send(Buffer.from([0x1b, 0x40]));

    expect(runner.fileCalls).toHaveLength(1);
    expect(runner.fileCalls[0]).toEqual({
      command: 'lp',
      args: ['-d', 'HPRT TP80C', '-o', 'raw', expect.any(String)],
    });
  });

  it('borra el archivo del ticket y el script temporal despues de imprimir', async () => {
    const runner = new FakeRunner();
    let scriptPath = '';
    let ticketPath = '';
    runner.runFile = async (_command, args) => {
      scriptPath = args[args.indexOf('-File') + 1] ?? '';
      const script = await readFile(scriptPath, 'utf8');
      // El script referencia al .prn por ruta dentro de ReadAllBytes('...').
      const match = /ReadAllBytes\('([^']+)'\)/.exec(script);
      ticketPath = match?.[1] ?? '';
    };
    const transport = new SpoolerTransport({
      printerName: 'HPRT TP80C',
      platform: 'win32',
      runner,
      tempDir: tmpdir(),
    });

    await transport.send(Buffer.from([0x1b, 0x40, 0x41]));

    expect(scriptPath).not.toBe('');
    expect(ticketPath).not.toBe('');
    expect(existsSync(scriptPath)).toBe(false);
    expect(existsSync(ticketPath)).toBe(false);
  });

  it('rechaza sin tocar el sistema de archivos si no hay impresora configurada', async () => {
    const runner = new FakeRunner();
    const transport = new SpoolerTransport({ printerName: '   ', runner });

    await expect(transport.send(Buffer.from('x'))).rejects.toThrow('impresora configurada');
    expect(runner.fileCalls).toHaveLength(0);
  });

  it('propaga el error y de todos modos borra los archivos temporales', async () => {
    const runner = new FakeRunner();
    runner.fail = true;
    const transport = new SpoolerTransport({
      printerName: 'HPRT TP80C',
      platform: 'win32',
      runner,
      tempDir: tmpdir(),
    });

    await expect(transport.send(Buffer.from('x'))).rejects.toThrow('el comando fallo');
    const scriptPath = runner.fileCalls[0]?.args[runner.fileCalls[0].args.indexOf('-File') + 1];
    expect(scriptPath === undefined || !existsSync(scriptPath)).toBe(true);
  });
});
