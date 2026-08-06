import { join } from 'node:path';
import { EnqueuePrintJobUseCase } from '@core/features/printing/application/enqueue-print-job.usecase.js';
import { GetOrCreateTemplateUseCase } from '@core/features/printing/application/get-or-create-template.usecase.js';
import { ListPrintJobsUseCase } from '@core/features/printing/application/list-print-jobs.usecase.js';
import { ProcessPrintQueueUseCase } from '@core/features/printing/application/process-print-queue.usecase.js';
import { UpdateTemplateUseCase } from '@core/features/printing/application/update-template.usecase.js';
import { NullFileTransport } from '@core/features/printing/infrastructure/transports/null-file-transport.js';
import { PrismaPrintJobRepository } from '@core/features/printing/infrastructure/prisma-print-job.repository.js';
import { PrismaTicketTemplateRepository } from '@core/features/printing/infrastructure/prisma-ticket-template.repository.js';
import type { SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';

export interface PrintingModule {
  readonly getOrCreateTemplate: GetOrCreateTemplateUseCase;
  readonly updateTemplate: UpdateTemplateUseCase;
  readonly enqueue: EnqueuePrintJobUseCase;
  readonly listJobs: ListPrintJobsUseCase;
  readonly processQueue: ProcessPrintQueueUseCase;
}

/**
 * Transporte activo: nulo/archivo (ADR-008) hasta que la instalacion declare
 * una impresora real. `TcpTransport` ya existe y esta probado (ver
 * `tcp-transport.spec.ts`), pero conectarlo a una impresora de verdad no se
 * puede verificar desde este entorno de desarrollo — queda para cuando haya
 * hardware a mano.
 */
export const createPrintingModule = (context: AppContext, siteId: SiteId): PrintingModule => {
  const printJobs = new PrismaPrintJobRepository(context.database.context);
  const templates = new PrismaTicketTemplateRepository(context.database.context);
  const transport = new NullFileTransport(
    join(context.paths.dataDir, 'print-previews'),
    context.clock,
    context.ids,
  );

  return {
    getOrCreateTemplate: new GetOrCreateTemplateUseCase({ templates, ids: context.ids, siteId }),
    updateTemplate: new UpdateTemplateUseCase({ templates, siteId }),
    enqueue: new EnqueuePrintJobUseCase({ printJobs, ids: context.ids, clock: context.clock }),
    listJobs: new ListPrintJobsUseCase(printJobs),
    processQueue: new ProcessPrintQueueUseCase({
      printJobs,
      printer: transport,
      clock: context.clock,
    }),
  };
};
