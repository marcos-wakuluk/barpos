import type { PrintJobId } from '../../../../shared/kernel/branded-id.js';
import type { PrintJob } from '../../domain/print-job.entity.js';

export interface PrintJobRepository {
  insert(job: PrintJob): Promise<void>;
  save(job: PrintJob): Promise<void>;
  findById(id: PrintJobId): Promise<PrintJob | null>;
  /** Trabajos pendientes, mas viejos primero: orden de llegada dentro de la cola. */
  listPending(limit: number): Promise<readonly PrintJob[]>;
  listRecent(limit: number): Promise<readonly PrintJob[]>;
}
