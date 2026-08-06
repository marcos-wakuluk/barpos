import type { PrintJobId } from '../../../shared/kernel/branded-id.js';
import type { PrintJob } from '../domain/print-job.entity.js';
import type { PrintJobRepository } from '../application/ports/print-job.repository.js';
import type { TicketPrinter } from '../application/ports/ticket-printer.js';

export class InMemoryPrintJobRepository implements PrintJobRepository {
  readonly items = new Map<string, PrintJob>();
  saveCalls = 0;

  insert(job: PrintJob): Promise<void> {
    this.items.set(job.id, job);
    return Promise.resolve();
  }

  save(job: PrintJob): Promise<void> {
    this.saveCalls += 1;
    this.items.set(job.id, job);
    return Promise.resolve();
  }

  findById(id: PrintJobId): Promise<PrintJob | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  listPending(limit: number): Promise<readonly PrintJob[]> {
    return Promise.resolve(
      [...this.items.values()]
        .filter((job) => job.isPending)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(0, limit),
    );
  }

  listRecent(limit: number): Promise<readonly PrintJob[]> {
    return Promise.resolve(
      [...this.items.values()]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit),
    );
  }
}

/** Impresora falsa: cada `send` se registra, y falla si `shouldFail` devuelve true. */
export class FakeTicketPrinter implements TicketPrinter {
  readonly sent: Buffer[] = [];
  shouldFail: (attempt: number) => boolean = () => false;
  private attempt = 0;

  send(payload: Buffer): Promise<void> {
    this.attempt += 1;
    if (this.shouldFail(this.attempt)) {
      return Promise.reject(new Error('Impresora desconectada'));
    }
    this.sent.push(payload);
    return Promise.resolve();
  }
}
