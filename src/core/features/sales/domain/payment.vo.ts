import { Money } from '../../../shared/domain/money.js';
import type { PaymentId } from '../../../shared/kernel/branded-id.js';
import { SalesErrors } from './sales.errors.js';

export const PaymentMethod = {
  CASH: 'CASH',
  CARD_DEBIT: 'CARD_DEBIT',
  CARD_CREDIT: 'CARD_CREDIT',
  TRANSFER: 'TRANSFER',
  QR: 'QR',
  VOUCHER: 'VOUCHER',
  OTHER: 'OTHER',
} as const;

export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

/** Solo el efectivo entra al cajon; el resto se concilia contra el posnet. */
export const isCashMethod = (method: PaymentMethod): boolean => method === PaymentMethod.CASH;

export interface PaymentSnapshot {
  readonly id: PaymentId;
  readonly method: PaymentMethod;
  readonly amountCents: number;
  readonly tenderedCents: number | null;
  readonly changeCents: number | null;
  readonly reference: string | null;
}

type PaymentState = { -readonly [K in keyof PaymentSnapshot]: PaymentSnapshot[K] };

const money = (cents: number | null): Money | null =>
  cents === null ? null : Money.fromCents(cents);

export class Payment {
  private constructor(private readonly state: PaymentState) {
    Object.freeze(this);
  }

  get id(): PaymentId {
    return this.state.id;
  }
  get method(): PaymentMethod {
    return this.state.method;
  }
  get amount(): Money {
    return Money.fromCents(this.state.amountCents);
  }
  get tendered(): Money | null {
    return money(this.state.tenderedCents);
  }
  get change(): Money | null {
    return money(this.state.changeCents);
  }
  get reference(): string | null {
    return this.state.reference;
  }

  static create(input: {
    id: PaymentId;
    method: PaymentMethod;
    amount: Money;
    tendered?: Money | null;
    reference?: string | null;
  }): Payment {
    const { amount, tendered } = input;

    const base = {
      id: input.id,
      method: input.method,
      amountCents: amount.cents,
      reference: input.reference ?? null,
    };

    if (tendered == null) {
      return new Payment({ ...base, tenderedCents: null, changeCents: null });
    }

    // El vuelto se calcula en el dominio y no en la UI: es plata, y una resta
    // hecha en el renderer no tiene tests ni auditoria.
    if (tendered.compare(amount) === -1) {
      throw SalesErrors.insufficientTender();
    }

    return new Payment({
      ...base,
      tenderedCents: tendered.cents,
      changeCents: tendered.minus(amount).cents,
    });
  }

  static fromSnapshot(snapshot: PaymentSnapshot): Payment {
    return new Payment({ ...snapshot });
  }

  get isCash(): boolean {
    return isCashMethod(this.state.method);
  }

  negated(id: PaymentId): Payment {
    return new Payment({
      ...this.state,
      id,
      amountCents: -this.state.amountCents,
      tenderedCents: null,
      changeCents: null,
    });
  }

  toSnapshot(): PaymentSnapshot {
    return { ...this.state };
  }
}
