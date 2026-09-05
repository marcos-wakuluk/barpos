import { execFile } from 'node:child_process';
import { unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { TicketPrinter } from '../../application/ports/ticket-printer.js';

const execFileAsync = promisify(execFile);

export interface SpoolerRunner {
  /** Comando y argumentos por separado, nunca por un shell (nada que escapar). */
  runFile(command: string, args: readonly string[]): Promise<void>;
}

class NodeSpoolerRunner implements SpoolerRunner {
  async runFile(command: string, args: readonly string[]): Promise<void> {
    await execFileAsync(command, args, { windowsHide: true });
  }
}

export interface SpoolerTransportOptions {
  readonly printerName: string;
  readonly platform?: NodeJS.Platform;
  readonly runner?: SpoolerRunner;
  readonly tempDir?: string;
}

const tempFileName = (extension: string): string =>
  `barpos-ticket-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

/** Duplica comillas simples para meter un valor en un string literal de PowerShell. */
const escapeForPowerShellString = (value: string): string => value.replace(/'/g, "''");

/**
 * Clase C# inyectada en el script de PowerShell via `Add-Type`: envuelve
 * `winspool.drv` (`OpenPrinter`/`StartDocPrinter` con datatype "RAW"/
 * `WritePrinter`), el mismo mecanismo que usan las librerias de impresion
 * termica de verdad. Separada de `buildRawPrintScript` para no pasar el
 * limite de lineas por funcion del linter — es texto fijo, no una plantilla.
 */
const RAW_PRINTER_HELPER_CSHARP = `
using System;
using System.Runtime.InteropServices;
public class BarPosRawPrinter {
    [StructLayout(LayoutKind.Sequential)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }
    [DllImport("winspool.drv", CharSet = CharSet.Ansi, SetLastError = true, ExactSpelling = true)]
    public static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pd);
    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);
    [DllImport("winspool.drv", CharSet = CharSet.Ansi, SetLastError = true)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, DOCINFOA di);
    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);
    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);
    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);
    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

    public static bool SendBytes(string printerName, byte[] bytes) {
        IntPtr hPrinter;
        DOCINFOA di = new DOCINFOA();
        di.pDocName = "Ticket BarPOS";
        di.pDataType = "RAW";
        if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) { return false; }
        try {
            if (!StartDocPrinter(hPrinter, 1, di)) { return false; }
            try {
                if (!StartPagePrinter(hPrinter)) { return false; }
                IntPtr unmanagedBytes = Marshal.AllocHGlobal(bytes.Length);
                try {
                    Marshal.Copy(bytes, 0, unmanagedBytes, bytes.Length);
                    int written;
                    bool ok = WritePrinter(hPrinter, unmanagedBytes, bytes.Length, out written);
                    EndPagePrinter(hPrinter);
                    return ok;
                } finally {
                    Marshal.FreeHGlobal(unmanagedBytes);
                }
            } finally {
                EndDocPrinter(hPrinter);
            }
        } finally {
            ClosePrinter(hPrinter);
        }
    }
}
`;

/**
 * Script que manda los bytes crudos al spooler de Windows usando la clase de
 * arriba. Por que no el comando `PRINT` de MS-DOS (lo que se probo primero y
 * fallaba en produccion): corriendo sin consola -como cualquier app de
 * Electron- se queda esperando confirmacion por teclado y nunca termina ni
 * falla, asi que el trabajo quedaba "pendiente" para siempre sin aviso.
 * `WritePrinter` no pide nada por stdin y ademas evita que el driver
 * reformatee el ESC/POS crudo como si fuera texto comun, que es otro motivo
 * por el que `PRINT` podia no imprimir nada aunque la impresora funcionara
 * bien.
 */
const buildRawPrintScript = (printerName: string, ticketFilePath: string): string => `
$ErrorActionPreference = 'Stop'
$bytes = [System.IO.File]::ReadAllBytes('${escapeForPowerShellString(ticketFilePath)}')
Add-Type -TypeDefinition @"
${RAW_PRINTER_HELPER_CSHARP}
"@
$ok = [BarPosRawPrinter]::SendBytes('${escapeForPowerShellString(printerName)}', $bytes)
if (-not $ok) {
    Write-Error 'No se pudo enviar el ticket a la impresora.'
    exit 1
}
`;

/**
 * Transporte via spooler del sistema operativo (ADR-008, "windows-raw" en la
 * configuracion): la forma robusta de imprimir en una termica conectada por
 * USB sin hablar el protocolo USB directo ni depender de un binario nativo
 * para eso (evita repetir el dolor de compilar modulos nativos multiplataforma
 * que ya tuvimos con better-sqlite3).
 *
 * En Windows habla directo con `winspool.drv` via PowerShell (ver
 * `buildRawPrintScript`). En macOS/Linux usa CUPS (`lp -o raw`), el
 * equivalente para desarrollo y para el dia que haya una termica conectada a
 * una Mac.
 */
export class SpoolerTransport implements TicketPrinter {
  private readonly platform: NodeJS.Platform;
  private readonly runner: SpoolerRunner;
  private readonly tempDir: string;

  constructor(private readonly options: SpoolerTransportOptions) {
    this.platform = options.platform ?? process.platform;
    this.runner = options.runner ?? new NodeSpoolerRunner();
    this.tempDir = options.tempDir ?? tmpdir();
  }

  async send(payload: Buffer): Promise<void> {
    const printerName = this.options.printerName.trim();
    if (printerName.length === 0) {
      throw new Error('No hay una impresora configurada en Ajustes > Impresion.');
    }

    const ticketFile = join(this.tempDir, tempFileName('prn'));
    await writeFile(ticketFile, payload);
    try {
      if (this.platform === 'win32') {
        await this.printOnWindows(printerName, ticketFile);
      } else {
        await this.runner.runFile('lp', ['-d', printerName, '-o', 'raw', ticketFile]);
      }
    } finally {
      await unlink(ticketFile).catch((): void => undefined);
    }
  }

  private async printOnWindows(printerName: string, ticketFile: string): Promise<void> {
    const scriptFile = join(this.tempDir, tempFileName('ps1'));
    await writeFile(scriptFile, buildRawPrintScript(printerName, ticketFile), 'utf8');
    try {
      await this.runner.runFile('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        scriptFile,
      ]);
    } finally {
      await unlink(scriptFile).catch((): void => undefined);
    }
  }
}
