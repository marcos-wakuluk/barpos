import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import { asId, type PrintJobId } from '../../../shared/kernel/branded-id.js';
import { PrintJob, type PrintJobKind, type PrintJobStatus } from '../domain/print-job.entity.js';
import type { PrintJobRepository } from '../application/ports/print-job.repository.js';

interface PrintJobRow {
  id: string;
  saleId: string | null;
  templateId: string | null;
  kind: string;
  status: string;
  payload: Uint8Array;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  printedAt: Date | null;
}

const toEntity = (row: PrintJobRow): PrintJob =>
  PrintJob.fromSnapshot({
    id: asId<PrintJobId>(row.id),
    saleId: row.saleId,
    templateId: row.templateId,
    kind: row.kind as PrintJobKind,
    status: row.status as PrintJobStatus,
    payload: Buffer.from(row.payload),
    attempts: row.attempts,
    lastError: row.lastError,
    createdAt: row.createdAt,
    printedAt: row.printedAt,
  });

export class PrismaPrintJobRepository implements PrintJobRepository {
  constructor(private readonly context: PrismaContext) {}

  async insert(job: PrintJob): Promise<void> {
    const snapshot = job.toSnapshot();
    await this.context.client.printJob.create({
      data: {
        id: snapshot.id,
        saleId: snapshot.saleId,
        templateId: snapshot.templateId,
        kind: snapshot.kind,
        status: snapshot.status,
        payload: new Uint8Array(snapshot.payload),
        attempts: snapshot.attempts,
        lastError: snapshot.lastError,
        createdAt: snapshot.createdAt,
        printedAt: snapshot.printedAt,
      },
    });
  }

  async save(job: PrintJob): Promise<void> {
    const snapshot = job.toSnapshot();
    await this.context.client.printJob.update({
      where: { id: snapshot.id },
      data: {
        status: snapshot.status,
        attempts: snapshot.attempts,
        lastError: snapshot.lastError,
        printedAt: snapshot.printedAt,
      },
    });
  }

  async findById(id: PrintJobId): Promise<PrintJob | null> {
    const row = await this.context.client.printJob.findUnique({ where: { id } });
    return row === null ? null : toEntity(row);
  }

  async listPending(limit: number): Promise<readonly PrintJob[]> {
    const rows = await this.context.client.printJob.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map(toEntity);
  }

  async listRecent(limit: number): Promise<readonly PrintJob[]> {
    const rows = await this.context.client.printJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(toEntity);
  }
}
