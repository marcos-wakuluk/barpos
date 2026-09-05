import type { TicketPrinter } from '@core/features/printing/application/ports/ticket-printer.js';
import { NullFileTransport } from '@core/features/printing/infrastructure/transports/null-file-transport.js';
import { SpoolerTransport } from '@core/features/printing/infrastructure/transports/spooler-transport.js';
import { TcpTransport } from '@core/features/printing/infrastructure/transports/tcp-transport.js';
import type { PrintingConfig } from '@contracts/dto/app-config.dto.js';
import type { Clock } from '@core/shared/kernel/clock.js';
import type { IdGenerator } from '@core/shared/kernel/id.js';

/**
 * Elige el transporte real en cada envio, leyendo la config vigente en ese
 * momento en vez de fijarla al arrancar la app. Asi, cambiar la impresora en
 * Ajustes > Impresion se aplica al toque (sin reiniciar BarPOS), que es lo
 * que un cajero necesita cuando recien conecta el hardware.
 */
export class ConfigDrivenTransport implements TicketPrinter {
  constructor(
    private readonly getConfig: () => PrintingConfig,
    private readonly fallbackDir: string,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  send(payload: Buffer): Promise<void> {
    return this.resolve(this.getConfig()).send(payload);
  }

  private resolve(config: PrintingConfig): TicketPrinter {
    switch (config.transport) {
      case 'windows-raw':
        return new SpoolerTransport({ printerName: config.deviceName });
      case 'network':
        return new TcpTransport({ host: config.host, port: config.port });
      case 'none':
      case 'file':
        return new NullFileTransport(this.fallbackDir, this.clock, this.ids);
    }
  }
}
