import type { UseCase } from '../../../shared/application/use-case.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { isDueForRetry } from './backoff.js';
import type { PrintJobRepository } from './ports/print-job.repository.js';
import type { TicketPrinter } from './ports/ticket-printer.js';

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_BATCH_SIZE = 10;

export interface ProcessPrintQueueDependencies {
  readonly printJobs: PrintJobRepository;
  readonly printer: TicketPrinter;
  readonly clock: Clock;
  readonly maxAttempts?: number;
}

export interface ProcessPrintQueueResult {
  readonly printed: number;
  readonly failed: number;
  readonly skipped: number;
}

/**
 * Procesa la cola: cada trabajo pendiente que ya cumplio su backoff se manda
 * al transporte activo. Si falla, queda pendiente para el proximo intento
 * hasta agotar `maxAttempts`, y ahi pasa a FAILED sin bloquear al resto.
 */
export class ProcessPrintQueueUseCase implements UseCase<void, ProcessPrintQueueResult> {
  constructor(private readonly deps: ProcessPrintQueueDependencies) {}

  async execute(): Promise<Result<ProcessPrintQueueResult, AppError>> {
    const now = this.deps.clock.now();
    const maxAttempts = this.deps.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    const pending = await this.deps.printJobs.listPending(DEFAULT_BATCH_SIZE);

    let printed = 0;
    let failed = 0;
    let skipped = 0;

    for (const job of pending) {
      if (!isDueForRetry({ attempts: job.attempts, createdAt: job.createdAt, now })) {
        skipped += 1;
        continue;
      }

      try {
        await this.deps.printer.send(job.payload);
        job.markPrinted(now);
        printed += 1;
      } catch (error) {
        job.recordFailure(error instanceof Error ? error.message : String(error), maxAttempts);
        failed += job.status === 'FAILED' ? 1 : 0;
      }

      await this.deps.printJobs.save(job);
    }

    return ok({ printed, failed, skipped });
  }
}
