import { AggregateRoot } from '../../../shared/domain/domain-event.js';
import { Money } from '../../../shared/domain/money.js';
import type { PaymentId, SaleId, SaleLineId, UserId } from '../../../shared/kernel/branded-id.js';
import { Payment } from './payment.vo.js';
import { SaleLine } from './sale-line.vo.js';
import { SalesErrors } from './sales.errors.js';
import { SaleStatus, SaleType, type SaleIdentity, type SaleSnapshot } from './sale.types.js';

export * from './sale.types.js';

interface SaleState {
  readonly identity: SaleIdentity;
  readonly type: SaleType;
  status: SaleStatus;
  readonly lines: readonly SaleLine[];
  readonly payments: readonly Payment[];
  readonly occurredAt: Date;
  readonly voidsSaleId: SaleId | null;
  readonly voidReason: string | null;
  readonly authorizedById: UserId | null;
  readonly clientRequestId: string | null;
}

/**
 * Venta. Append-only: nunca se edita ni se borra (ADR-006).
 *
 * Anular no modifica la venta original mas alla de marcarla `VOIDED`: genera una
 * venta nueva de tipo VOID con los importes en negativo. El total del turno es
 * siempre una suma sobre el libro completo, y por eso el libro es auditable.
 */
export class Sale extends AggregateRoot<SaleId> {
  private constructor(private readonly state: SaleState) {
    super(state.identity.id);
  }

  get identity(): SaleIdentity {
    return this.state.identity;
  }
  get type(): SaleType {
    return this.state.type;
  }
  get lines(): readonly SaleLine[] {
    return this.state.lines;
  }
  get payments(): readonly Payment[] {
    return this.state.payments;
  }
  get occurredAt(): Date {
    return this.state.occurredAt;
  }
  get voidsSaleId(): SaleId | null {
    return this.state.voidsSaleId;
  }
  get voidReason(): string | null {
    return this.state.voidReason;
  }
  get authorizedById(): UserId | null {
    return this.state.authorizedById;
  }
  get clientRequestId(): string | null {
    return this.state.clientRequestId;
  }

  static register(input: {
    identity: SaleIdentity;
    lines: readonly SaleLine[];
    payments: readonly Payment[];
    now: Date;
    clientRequestId?: string | null;
  }): Sale {
    if (input.lines.length === 0) {
      throw SalesErrors.emptySale();
    }

    // Se normaliza el orden en el alta: `lineOrder` define como se imprime el
    // ticket, y el orden de un ticket no puede depender de como devolvio las
    // filas la base. Ordenamiento estable: empates conservan el orden de carga.
    const lines = [...input.lines].sort((a, b) => a.lineOrder - b.lineOrder);

    const total = Money.sum(lines.map((l) => l.total));
    if (total.isNegative()) {
      throw SalesErrors.negativeTotal();
    }

    const paid = Money.sum(input.payments.map((p) => p.amount));
    if (!paid.equals(total)) {
      throw SalesErrors.paymentMismatch(total.cents, paid.cents);
    }

    const sale = new Sale({
      identity: input.identity,
      type: SaleType.SALE,
      status: SaleStatus.COMPLETED,
      lines,
      payments: input.payments,
      occurredAt: input.now,
      voidsSaleId: null,
      voidReason: null,
      authorizedById: null,
      clientRequestId: input.clientRequestId ?? null,
    });

    sale.record({
      eventType: 'SaleRegistered',
      aggregateType: 'Sale',
      aggregateId: sale.id,
      occurredAt: input.now,
      payload: {
        saleId: sale.id,
        sessionId: input.identity.sessionId,
        saleNumber: input.identity.saleNumber,
        totalCents: total.cents,
        lineCount: lines.length,
      },
    });

    return sale;
  }

  static fromSnapshot(s: SaleSnapshot): Sale {
    return new Sale({
      identity: {
        id: s.id,
        siteId: s.siteId,
        deviceId: s.deviceId,
        sessionId: s.sessionId,
        saleNumber: s.saleNumber,
        businessDate: s.businessDate,
        cashierId: s.cashierId,
      },
      type: s.type,
      status: s.status,
      lines: s.lines.map((line) => SaleLine.fromSnapshot(line)),
      payments: s.payments.map((payment) => Payment.fromSnapshot(payment)),
      occurredAt: s.occurredAt,
      voidsSaleId: s.voidsSaleId,
      voidReason: s.voidReason,
      authorizedById: s.authorizedById,
      clientRequestId: s.clientRequestId,
    });
  }

  get status(): SaleStatus {
    return this.state.status;
  }
  get isVoided(): boolean {
    return this.state.status === SaleStatus.VOIDED;
  }
  get isVoidEntry(): boolean {
    return this.state.type === SaleType.VOID;
  }

  get subtotal(): Money {
    return Money.sum(this.lines.map((l) => l.gross));
  }
  get discount(): Money {
    return Money.sum(this.lines.map((l) => l.discount));
  }
  get total(): Money {
    return Money.sum(this.lines.map((l) => l.total));
  }

  /** Solo esto entra al cajon y cuenta para el arqueo. */
  get cashTotal(): Money {
    return Money.sum(this.payments.filter((p) => p.isCash).map((p) => p.amount));
  }

  /**
   * Genera la contrapartida de anulacion.
   *
   * Devuelve una venta nueva y marca la original como VOIDED. Los importes de la
   * original **no se tocan**: eso es lo que permite reconstruir la noche entera
   * y detectar el fraude clasico de vender, embolsar y anular.
   */
  voidWith(input: {
    identity: SaleIdentity;
    reason: string;
    authorizedById: UserId;
    now: Date;
    lineIds: readonly SaleLineId[];
    paymentIds: readonly PaymentId[];
  }): Sale {
    if (this.isVoidEntry) {
      throw SalesErrors.cannotVoidVoid();
    }
    if (this.isVoided) {
      throw SalesErrors.alreadyVoided(this.id);
    }

    const reason = input.reason.trim();
    if (reason.length === 0) {
      throw SalesErrors.voidReasonRequired();
    }

    this.state.status = SaleStatus.VOIDED;

    const voidEntry = new Sale({
      identity: input.identity,
      type: SaleType.VOID,
      status: SaleStatus.COMPLETED,
      lines: this.state.lines.map((line, i) => line.negated(input.lineIds[i] ?? line.id)),
      payments: this.state.payments.map((p, i) => p.negated(input.paymentIds[i] ?? p.id)),
      occurredAt: input.now,
      voidsSaleId: this.id,
      voidReason: reason,
      authorizedById: input.authorizedById,
      clientRequestId: null,
    });

    voidEntry.record({
      eventType: 'SaleVoided',
      aggregateType: 'Sale',
      aggregateId: voidEntry.id,
      occurredAt: input.now,
      payload: {
        voidSaleId: voidEntry.id,
        originalSaleId: this.id,
        totalCents: voidEntry.total.cents,
        reason,
        authorizedById: input.authorizedById,
      },
    });

    return voidEntry;
  }

  toSnapshot(): SaleSnapshot {
    return {
      ...this.state.identity,
      type: this.state.type,
      status: this.state.status,
      subtotalCents: this.subtotal.cents,
      discountCents: this.discount.cents,
      totalCents: this.total.cents,
      occurredAt: this.state.occurredAt,
      voidsSaleId: this.state.voidsSaleId,
      voidReason: this.state.voidReason,
      authorizedById: this.state.authorizedById,
      clientRequestId: this.state.clientRequestId,
      lines: this.state.lines.map((l) => l.toSnapshot()),
      payments: this.state.payments.map((p) => p.toSnapshot()),
    };
  }
}
