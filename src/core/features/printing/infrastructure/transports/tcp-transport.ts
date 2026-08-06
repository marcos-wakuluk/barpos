import { Socket } from 'node:net';
import type { TicketPrinter } from '../../application/ports/ticket-printer.js';

export interface TcpTransportOptions {
  readonly host: string;
  readonly port: number;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Transporte de red TCP:9100 (ADR-008): el estandar de facto para impresoras
 * Ethernet. Abre una conexion por ticket, escribe los bytes y cierra: no hay
 * nada que mantener vivo entre ventas.
 */
export class TcpTransport implements TicketPrinter {
  constructor(private readonly options: TcpTransportOptions) {}

  send(payload: Buffer): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = new Socket();
      const timeoutMs = this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

      const fail = (error: Error): void => {
        socket.destroy();
        reject(error);
      };

      socket.setTimeout(timeoutMs, () => {
        fail(
          new Error(
            `Tiempo de espera agotado conectando a ${this.options.host}:${this.options.port}`,
          ),
        );
      });
      socket.once('error', fail);

      socket.connect(this.options.port, this.options.host, () => {
        socket.write(payload, (error) => {
          if (error) {
            fail(error);
            return;
          }
          socket.end();
        });
      });

      socket.once('close', (hadError) => {
        if (!hadError) {
          resolve();
        }
      });
    });
  }
}
