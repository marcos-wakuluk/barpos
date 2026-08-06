import type { UseCase } from '../../../shared/application/use-case.js';
import { asId, type PrintJobId } from '../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import type { IdGenerator } from '../../../shared/kernel/id.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import { PrintJob, type PrintJobKind } from '../domain/print-job.entity.js';
import type { PrintJobRepository } from './ports/print-job.repository.js';

export interface EnqueuePrintJobInput {
  readonly payload: Buffer;
  readonly saleId?: string | null;
  readonly templateId?: string | null;
  readonly kind?: PrintJobKind;
}

export interface EnqueuePrintJobDependencies {
  readonly printJobs: PrintJobRepository;
  readonly ids: IdGenerator;
  readonly clock: Clock;
}

/**
 * Encola un trabajo de impresion. Nunca falla por culpa de la impresora: eso
 * es exactamente lo que la cola existe para absorber (docs/07, "la venta
 * nunca falla" tambien vale para el ticket).
 */
export class EnqueuePrintJobUseCase implements UseCase<EnqueuePrintJobInput, string> {
  constructor(private readonly deps: EnqueuePrintJobDependencies) {}

  async execute(input: EnqueuePrintJobInput): Promise<Result<string, AppError>> {
    const job = PrintJob.create({
      id: asId<PrintJobId>(this.deps.ids.next()),
      saleId: input.saleId ?? null,
      templateId: input.templateId ?? null,
      ...(input.kind === undefined ? {} : { kind: input.kind }),
      payload: input.payload,
      now: this.deps.clock.now(),
    });

    await this.deps.printJobs.insert(job);
    return ok(job.id);
  }
}
