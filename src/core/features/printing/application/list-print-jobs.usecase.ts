import type { UseCase } from '../../../shared/application/use-case.js';
import type { AppError } from '../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../shared/kernel/result.js';
import type { PrintJob } from '../domain/print-job.entity.js';
import type { PrintJobRepository } from './ports/print-job.repository.js';

const DEFAULT_LIMIT = 30;

export class ListPrintJobsUseCase implements UseCase<void, readonly PrintJob[]> {
  constructor(private readonly printJobs: PrintJobRepository) {}

  async execute(): Promise<Result<readonly PrintJob[], AppError>> {
    return ok(await this.printJobs.listRecent(DEFAULT_LIMIT));
  }
}
