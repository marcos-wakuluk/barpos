import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ensureDir } from '../../../../shared/infrastructure/fs/atomic-file.js';
import type { TicketPrinter } from '../../application/ports/ticket-printer.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';

/**
 * Transporte nulo/archivo (ADR-008): "sin impresora" y desarrollo. En vez de
 * mandar bytes a un puerto, los deja en disco. Nunca falla: es el modo que
 * usa el modo de simulacion cuando no hay hardware para verificar de verdad.
 */
export class NullFileTransport implements TicketPrinter {
  constructor(
    private readonly outputDir: string,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async send(payload: Buffer): Promise<void> {
    ensureDir(this.outputDir);
    const stamp = this.clock.now().toISOString().replace(/[:.]/g, '-');
    const path = join(this.outputDir, `ticket-${stamp}-${this.ids.next()}.prn`);
    await writeFile(path, payload);
  }
}
