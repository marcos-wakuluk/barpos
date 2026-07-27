import { AggregateRoot } from '../../../shared/domain/domain-event.js';
import { Money } from '../../../shared/domain/money.js';
import type { CashSessionId, DeviceId, SiteId, UserId } from '../../../shared/kernel/branded-id.js';
import { CashErrors } from './cash.errors.js';
import type { CashTotals } from './cash-totals.vo.js';

export const CashSessionStatus = { OPEN: 'OPEN', CLOSED: 'CLOSED' } as const;
export type CashSessionStatus = (typeof CashSessionStatus)[keyof typeof CashSessionStatus];

export interface CashSessionSnapshot {
  readonly id: CashSessionId;
  readonly siteId: SiteId;
  readonly deviceId: DeviceId;
  readonly sessionNumber: number;
  readonly businessDate: Date;
  readonly status: CashSessionStatus;
  readonly openedById: UserId;
  readonly openedAt: Date;
  readonly openingCents: number;
  readonly closedById: UserId | null;
  readonly closedAt: Date | null;
  readonly countedCents: number | null;
  readonly expectedCents: number | null;
  readonly differenceCents: number | null;
  readonly closingNote: string | null;
}

export interface CloseResult {
  readonly expected: Money;
  readonly counted: Money;
  readonly difference: Money;
}

/**
 * Turno de caja. Es el agregado que hace auditable la noche.
 *
 * El cierre es **ciego**: el cajero informa lo que conto sin ver lo que el
 * sistema espera. Si viera el numero, lo copiaria, y el arqueo dejaria de ser
 * un control para convertirse en un tramite (doc 04, seccion 4).
 */
type CashSessionState = { -readonly [K in keyof CashSessionSnapshot]: CashSessionSnapshot[K] };

const money = (cents: number | null): Money | null =>
  cents === null ? null : Money.fromCents(cents);

export class CashSession extends AggregateRoot<CashSessionId> {
  private constructor(private readonly state: CashSessionState) {
    super(state.id);
  }

  get siteId(): SiteId {
    return this.state.siteId;
  }
  get deviceId(): DeviceId {
    return this.state.deviceId;
  }
  get sessionNumber(): number {
    return this.state.sessionNumber;
  }
  get businessDate(): Date {
    return this.state.businessDate;
  }
  get openedById(): UserId {
    return this.state.openedById;
  }
  get openedAt(): Date {
    return this.state.openedAt;
  }
  get openingFloat(): Money {
    return Money.fromCents(this.state.openingCents);
  }

  static open(input: {
    id: CashSessionId;
    siteId: SiteId;
    deviceId: DeviceId;
    sessionNumber: number;
    businessDate: Date;
    openedById: UserId;
    openingFloat: Money;
    now: Date;
  }): CashSession {
    if (input.openingFloat.isNegative()) {
      throw CashErrors.negativeOpeningFloat();
    }

    const session = new CashSession({
      id: input.id,
      siteId: input.siteId,
      deviceId: input.deviceId,
      sessionNumber: input.sessionNumber,
      businessDate: input.businessDate,
      status: CashSessionStatus.OPEN,
      openedById: input.openedById,
      openedAt: input.now,
      openingCents: input.openingFloat.cents,
      closedById: null,
      closedAt: null,
      countedCents: null,
      expectedCents: null,
      differenceCents: null,
      closingNote: null,
    });

    session.record({
      eventType: 'CashSessionOpened',
      aggregateType: 'CashSession',
      aggregateId: input.id,
      occurredAt: input.now,
      payload: {
        sessionNumber: input.sessionNumber,
        deviceId: input.deviceId,
        openingCents: input.openingFloat.cents,
      },
    });

    return session;
  }

  static fromSnapshot(snapshot: CashSessionSnapshot): CashSession {
    return new CashSession({ ...snapshot });
  }

  get status(): CashSessionStatus {
    return this.state.status;
  }
  get isOpen(): boolean {
    return this.state.status === CashSessionStatus.OPEN;
  }
  get closedAt(): Date | null {
    return this.state.closedAt;
  }
  get closedById(): UserId | null {
    return this.state.closedById;
  }
  get counted(): Money | null {
    return money(this.state.countedCents);
  }
  get expected(): Money | null {
    return money(this.state.expectedCents);
  }
  get difference(): Money | null {
    return money(this.state.differenceCents);
  }
  get closingNote(): string | null {
    return this.state.closingNote;
  }

  /** Ninguna venta puede registrarse contra una sesion cerrada. Nunca. */
  assertOpen(): void {
    if (!this.isOpen) {
      throw CashErrors.sessionClosed(this.id);
    }
  }

  /** Corte X: foto de control que no cierra el turno. */
  peek(totals: CashTotals): Money {
    return totals.expectedCash(this.openingFloat);
  }

  close(input: {
    counted: Money;
    totals: CashTotals;
    closedById: UserId;
    now: Date;
    note?: string | null;
    differenceThreshold: Money;
  }): CloseResult {
    this.assertOpen();
    if (input.counted.isNegative()) {
      throw CashErrors.negativeCount();
    }

    const expected = input.totals.expectedCash(this.openingFloat);
    const difference = input.counted.minus(expected);
    const note = input.note?.trim() ?? '';

    if (Math.abs(difference.cents) > input.differenceThreshold.cents && note.length === 0) {
      throw CashErrors.closingNoteRequired(difference.cents);
    }

    this.state.status = CashSessionStatus.CLOSED;
    this.state.closedById = input.closedById;
    this.state.closedAt = input.now;
    this.state.countedCents = input.counted.cents;
    // Se congelan: el arqueo es un hecho de un momento dado y no debe cambiar
    // retroactivamente si manana se anula una venta vieja (doc 03, seccion 3).
    this.state.expectedCents = expected.cents;
    this.state.differenceCents = difference.cents;
    this.state.closingNote = note.length === 0 ? null : note;

    this.record({
      eventType: 'CashSessionClosed',
      aggregateType: 'CashSession',
      aggregateId: this.id,
      occurredAt: input.now,
      payload: {
        sessionNumber: this.state.sessionNumber,
        expectedCents: expected.cents,
        countedCents: input.counted.cents,
        differenceCents: difference.cents,
      },
    });

    return { expected, counted: input.counted, difference };
  }

  /** Cierre forzado por un administrador ante una sesion huerfana (crash, corte). */
  forceClose(input: { closedById: UserId; now: Date; reason: string }): void {
    this.assertOpen();
    this.state.status = CashSessionStatus.CLOSED;
    this.state.closedById = input.closedById;
    this.state.closedAt = input.now;
    this.state.closingNote = `CIERRE FORZADO: ${input.reason.trim()}`;

    this.record({
      eventType: 'CashSessionForceClosed',
      aggregateType: 'CashSession',
      aggregateId: this.id,
      occurredAt: input.now,
      payload: { sessionNumber: this.state.sessionNumber, reason: input.reason },
    });
  }

  toSnapshot(): CashSessionSnapshot {
    return { ...this.state };
  }
}
