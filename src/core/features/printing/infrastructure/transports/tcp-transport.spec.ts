import { createServer, type Server } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TcpTransport } from './tcp-transport.js';

describe('TcpTransport', () => {
  let server: Server;
  let port: number;
  let received: Buffer[];

  beforeEach(async () => {
    received = [];
    server = createServer((socket) => {
      socket.on('data', (chunk: Buffer) => {
        received.push(chunk);
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('No se pudo levantar el servidor de prueba');
    }
    port = address.port;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  });

  it('manda los bytes tal cual al servidor', async () => {
    const transport = new TcpTransport({ host: '127.0.0.1', port });
    await transport.send(Buffer.from([0x1b, 0x40, 0x41, 0x42]));

    // Un pequeno margen para que el servidor termine de procesar el 'data'.
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(Buffer.concat(received)).toEqual(Buffer.from([0x1b, 0x40, 0x41, 0x42]));
  });

  it('rechaza si no hay nadie escuchando en el puerto', async () => {
    const transport = new TcpTransport({ host: '127.0.0.1', port: 1, timeoutMs: 1000 });
    await expect(transport.send(Buffer.from('x'))).rejects.toThrow();
  });
});
