import { Entity } from '../../../shared/domain/entity.js';
import type { PrintJobId } from '../../../shared/kernel/branded-id.js';

export const PrintJobStatus = { PENDING: 'PENDING', PRINTED: 'PRINTED', FAILED: 'FAILED' } as const;
export type PrintJobStatus = (typeof PrintJobStatus)[keyof typeof PrintJobStatus];

export const PrintJobKind = { TICKET: 'TICKET', TEST: 'TEST' } as const;
export type PrintJobKind = (typeof PrintJobKind)[keyof typeof PrintJobKind];

export interface PrintJobSnapshot {
  readonly id: PrintJobId;
  readonly saleId: string | null;
  readonly templateId: string | null;
  readonly kind: PrintJobKind;
  readonly status: PrintJobStatus;
  readonly payload: Buffer;
  readonly attempts: number;
  readonly lastError: string | null;
  readonly createdAt: Date;
  readonly printedAt: Date | null;
}

type PrintJobState = { -readonly [K in keyof PrintJobSnapshot]: PrintJobSnapshot[K] };

/**
 * Trabajo de impresion en cola (ADR-008). La falla de una impresora nunca
 * pierde una venta: por eso esto vive en su propia tabla, aparte del ticket
 * que ya se registro. Reintenta con backoff hasta agotar los intentos.
 */
export class PrintJob extends Entity<PrintJobId> {
  private constructor(private readonly state: PrintJobState) {
    super(state.id);
  }

  static create(input: {
    id: PrintJobId;
    saleId?: string | null;
    templateId?: string | null;
    kind?: PrintJobKind;
    payload: Buffer;
    now: Date;
  }): PrintJob {
    return new PrintJob({
      id: input.id,
      saleId: input.saleId ?? null,
      templateId: input.templateId ?? null,
      kind: input.kind ?? PrintJobKind.TICKET,
      status: PrintJobStatus.PENDING,
      payload: input.payload,
      attempts: 0,
      lastError: null,
      createdAt: input.now,
      printedAt: null,
    });
  }

  static fromSnapshot(snapshot: PrintJobSnapshot): PrintJob {
    return new PrintJob({ ...snapshot });
  }

  get status(): PrintJobStatus {
    return this.state.status;
  }
  get kind(): PrintJobKind {
    return this.state.kind;
  }
  get payload(): Buffer {
    return this.state.payload;
  }
  get attempts(): number {
    return this.state.attempts;
  }
  get lastError(): string | null {
    return this.state.lastError;
  }
  get createdAt(): Date {
    return this.state.createdAt;
  }
  get saleId(): string | null {
    return this.state.saleId;
  }

  get isPending(): boolean {
    return this.state.status === PrintJobStatus.PENDING;
  }

  markPrinted(now: Date): void {
    this.state.status = PrintJobStatus.PRINTED;
    this.state.printedAt = now;
    this.state.lastError = null;
  }

  /** Un intento fallido consume un reintento; agotados, el trabajo se marca FAILED. */
  recordFailure(error: string, maxAttempts: number): void {
    this.state.attempts += 1;
    this.state.lastError = error;
    if (this.state.attempts >= maxAttempts) {
      this.state.status = PrintJobStatus.FAILED;
    }
  }

  toSnapshot(): PrintJobSnapshot {
    return { ...this.state };
  }
}
