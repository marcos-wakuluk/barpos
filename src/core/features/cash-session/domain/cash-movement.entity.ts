import { Entity } from '../../../shared/domain/entity.js';
import { Money } from '../../../shared/domain/money.js';
import type { CashMovementId, CashSessionId, UserId } from '../../../shared/kernel/branded-id.js';
import { CashErrors } from './cash.errors.js';

export const CashMovementType = {
  DEPOSIT: 'DEPOSIT',
  WITHDRAWAL: 'WITHDRAWAL',
  EXPENSE: 'EXPENSE',
  ADJUSTMENT: 'ADJUSTMENT',
} as const;

export type CashMovementType = (typeof CashMovementType)[keyof typeof CashMovementType];

/** El importe siempre se guarda positivo; el signo lo define el tipo. */
const SIGN: Readonly<Record<CashMovementType, 1 | -1>> = {
  DEPOSIT: 1,
  WITHDRAWAL: -1,
  EXPENSE: -1,
  ADJUSTMENT: 1,
};

export interface CashMovementSnapshot {
  readonly id: CashMovementId;
  readonly sessionId: CashSessionId;
  readonly type: CashMovementType;
  readonly amountCents: number;
  readonly reason: string;
  readonly userId: UserId;
  readonly createdAt: Date;
}

type CashMovementState = { -readonly [K in keyof CashMovementSnapshot]: CashMovementSnapshot[K] };

export class CashMovement extends Entity<CashMovementId> {
  private constructor(private readonly state: CashMovementState) {
    super(state.id);
  }

  get sessionId(): CashSessionId {
    return this.state.sessionId;
  }
  get type(): CashMovementType {
    return this.state.type;
  }
  get amount(): Money {
    return Money.fromCents(this.state.amountCents);
  }
  get reason(): string {
    return this.state.reason;
  }
  get userId(): UserId {
    return this.state.userId;
  }
  get createdAt(): Date {
    return this.state.createdAt;
  }

  static create(input: {
    id: CashMovementId;
    sessionId: CashSessionId;
    type: CashMovementType;
    amount: Money;
    reason: string;
    userId: UserId;
    now: Date;
  }): CashMovement {
    if (!input.amount.isPositive()) {
      throw CashErrors.movementNotPositive();
    }
    const reason = input.reason.trim();
    if (reason.length === 0) {
      throw CashErrors.reasonRequired();
    }

    return new CashMovement({
      id: input.id,
      sessionId: input.sessionId,
      type: input.type,
      amountCents: input.amount.cents,
      reason,
      userId: input.userId,
      createdAt: input.now,
    });
  }

  static fromSnapshot(snapshot: CashMovementSnapshot): CashMovement {
    return new CashMovement({ ...snapshot });
  }

  /** Impacto real sobre el cajon: positivo entra, negativo sale. */
  get signedAmount(): Money {
    return SIGN[this.type] === 1 ? this.amount : this.amount.negated();
  }

  toSnapshot(): CashMovementSnapshot {
    return { ...this.state };
  }
}
