import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import { unwrap } from '../../../shared/kernel/result.js';
import { FakeTicketPrinter, InMemoryPrintJobRepository } from '../testing/printing.doubles.js';
import { EnqueuePrintJobUseCase } from './enqueue-print-job.usecase.js';
import { ListPrintJobsUseCase } from './list-print-jobs.usecase.js';
import { ProcessPrintQueueUseCase } from './process-print-queue.usecase.js';

const NOW = new Date('2026-07-27T23:00:00Z');

describe('EnqueuePrintJobUseCase + ProcessPrintQueueUseCase', () => {
  let printJobs: InMemoryPrintJobRepository;
  let printer: FakeTicketPrinter;
  let clock: FixedClock;
  let enqueue: EnqueuePrintJobUseCase;

  beforeEach(() => {
    printJobs = new InMemoryPrintJobRepository();
    printer = new FakeTicketPrinter();
    clock = new FixedClock(NOW);
    enqueue = new EnqueuePrintJobUseCase({
      printJobs,
      ids: new SequentialIdGenerator('job'),
      clock,
    });
  });

  it('un trabajo encolado se imprime y queda PRINTED', async () => {
    await enqueue.execute({ payload: Buffer.from('ticket') });
    const process = new ProcessPrintQueueUseCase({ printJobs, printer, clock });

    const result = unwrap(await process.execute());

    expect(result.printed).toBe(1);
    expect(printer.sent).toHaveLength(1);
    const [job] = [...printJobs.items.values()];
    expect(job?.status).toBe('PRINTED');
  });

  it('si la impresora falla, el trabajo sigue pendiente para reintentar', async () => {
    printer.shouldFail = () => true;
    await enqueue.execute({ payload: Buffer.from('ticket') });
    const process = new ProcessPrintQueueUseCase({ printJobs, printer, clock, maxAttempts: 5 });

    await process.execute();

    const [job] = [...printJobs.items.values()];
    expect(job?.status).toBe('PENDING');
    expect(job?.attempts).toBe(1);
  });

  it('agotados los intentos, el trabajo pasa a FAILED', async () => {
    printer.shouldFail = () => true;
    await enqueue.execute({ payload: Buffer.from('ticket') });
    const process = new ProcessPrintQueueUseCase({ printJobs, printer, clock, maxAttempts: 2 });

    // Cada llamado respeta el backoff a partir de `createdAt`; se avanza el reloj
    // entre intentos para que `isDueForRetry` los deje pasar.
    await process.execute();
    clock.advanceMs(3000);
    await process.execute();

    const [job] = [...printJobs.items.values()];
    expect(job?.status).toBe('FAILED');
    expect(job?.attempts).toBe(2);
  });

  it('un trabajo que todavia no cumplio el backoff se salta sin consumir intento', async () => {
    printer.shouldFail = () => true;
    await enqueue.execute({ payload: Buffer.from('ticket') });
    const process = new ProcessPrintQueueUseCase({ printJobs, printer, clock, maxAttempts: 5 });

    await process.execute();
    const result = await process.execute(); // mismo reloj: todavia dentro del backoff

    const outcome = unwrap(result);
    expect(outcome.skipped).toBe(1);
    const [job] = [...printJobs.items.values()];
    expect(job?.attempts).toBe(1);
  });

  it('ListPrintJobsUseCase lista los trabajos mas recientes primero', async () => {
    await enqueue.execute({ payload: Buffer.from('a') });
    clock.advanceMs(1000);
    await enqueue.execute({ payload: Buffer.from('b') });

    const list = new ListPrintJobsUseCase(printJobs);
    const result = unwrap(await list.execute());

    expect(result).toHaveLength(2);
    expect(result[0]?.payload.toString()).toBe('b');
  });
});
