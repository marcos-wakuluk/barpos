import { describe, expect, it } from 'vitest';
import { Money } from '../../../shared/domain/money.js';
import {
  asId,
  type CashMovementId,
  type CashSessionId,
  type DeviceId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError, ConflictError } from '../../../shared/kernel/errors.js';
import { CashMovement, CashMovementType } from './cash-movement.entity.js';
import { CashSession } from './cash-session.entity.js';
import { CashTotals } from './cash-totals.vo.js';

const NOW = new Date('2026-07-28T05:00:00Z');
const SESSION = asId<CashSessionId>('cs1');
const USER = asId<UserId>('u1');
const THRESHOLD = Money.fromCents(100_000); // $1.000

const open = (openingCents = 5000_00): CashSession =>
  CashSession.open({
    id: SESSION,
    siteId: asId<SiteId>('s1'),
    deviceId: asId<DeviceId>('d1'),
    sessionNumber: 12,
    businessDate: new Date('2026-07-27T00:00:00Z'),
    openedById: USER,
    openingFloat: Money.fromCents(openingCents),
    now: new Date('2026-07-27T22:00:00Z'),
  });

interface TotalsOverride {
  cashSales?: number;
  cashVoids?: number;
  deposits?: number;
  withdrawals?: number;
  expenses?: number;
}

const totals = (over: TotalsOverride = {}): CashTotals =>
  CashTotals.of({
    cashSales: Money.fromCents(over.cashSales ?? 0),
    cashVoids: Money.fromCents(over.cashVoids ?? 0),
    deposits: Money.fromCents(over.deposits ?? 0),
    withdrawals: Money.fromCents(over.withdrawals ?? 0),
    expenses: Money.fromCents(over.expenses ?? 0),
  });

describe('CashTotals · formula del esperado', () => {
  it('suma ventas en efectivo e ingresos, resta anulaciones, retiros y gastos', () => {
    const expected = totals({
      cashSales: 482_500_00,
      cashVoids: 6_500_00,
      deposits: 10_000_00,
      withdrawals: 100_000_00,
      expenses: 3_000_00,
    }).expectedCash(Money.fromCents(5_000_00));

    // 5.000 + 482.500 - 6.500 + 10.000 - 100.000 - 3.000
    expect(expected.cents).toBe(388_000_00);
  });

  it('sin movimientos el esperado es el fondo inicial', () => {
    expect(CashTotals.zero().expectedCash(Money.fromCents(5_000_00)).cents).toBe(5_000_00);
  });
});

describe('CashSession · apertura', () => {
  it('nace abierta y emite el evento', () => {
    const session = open();
    expect(session.isOpen).toBe(true);
    expect(session.pullEvents().map((e) => e.eventType)).toEqual(['CashSessionOpened']);
  });

  it('rechaza un fondo inicial negativo', () => {
    expect(() => open(-1)).toThrow(BusinessRuleError);
  });

  it('acepta fondo inicial cero', () => {
    expect(open(0).openingFloat.isZero()).toBe(true);
  });
});

describe('CashSession · cierre con arqueo ciego', () => {
  it('calcula esperado, contado y diferencia', () => {
    const session = open(5_000_00);
    const result = session.close({
      counted: Money.fromCents(479_000_00),
      totals: totals({ cashSales: 482_500_00, withdrawals: 5_000_00 }),
      closedById: USER,
      now: NOW,
      note: 'faltante detectado',
      differenceThreshold: THRESHOLD,
    });

    expect(result.expected.cents).toBe(482_500_00);
    expect(result.counted.cents).toBe(479_000_00);
    expect(result.difference.cents).toBe(-3_500_00);
    expect(session.isOpen).toBe(false);
  });

  it('un sobrante da diferencia positiva', () => {
    const result = open(0).close({
      counted: Money.fromCents(101_00),
      totals: totals({ cashSales: 100_00 }),
      closedById: USER,
      now: NOW,
      differenceThreshold: THRESHOLD,
    });
    expect(result.difference.cents).toBe(1_00);
  });

  it('exige justificacion cuando la diferencia supera el umbral', () => {
    expect(() =>
      open(0).close({
        counted: Money.fromCents(0),
        totals: totals({ cashSales: 200_000 }),
        closedById: USER,
        now: NOW,
        differenceThreshold: THRESHOLD,
      }),
    ).toThrow(/justificar/);
  });

  it('no exige justificacion si la diferencia esta dentro del umbral', () => {
    const session = open(0);
    expect(() =>
      session.close({
        counted: Money.fromCents(99_000),
        totals: totals({ cashSales: 100_000 }),
        closedById: USER,
        now: NOW,
        differenceThreshold: THRESHOLD,
      }),
    ).not.toThrow();
  });

  it('congela los importes: no se recalculan despues', () => {
    const session = open(0);
    session.close({
      counted: Money.fromCents(100_00),
      totals: totals({ cashSales: 100_00 }),
      closedById: USER,
      now: NOW,
      differenceThreshold: THRESHOLD,
    });

    const snapshot = session.toSnapshot();
    expect(snapshot.expectedCents).toBe(100_00);
    expect(snapshot.differenceCents).toBe(0);
    expect(snapshot.closedAt).toEqual(NOW);
  });

  it('rechaza cerrar dos veces', () => {
    const session = open(0);
    const args = {
      counted: Money.zero(),
      totals: CashTotals.zero(),
      closedById: USER,
      now: NOW,
      differenceThreshold: THRESHOLD,
    };
    session.close(args);
    expect(() => session.close(args)).toThrow(ConflictError);
  });

  it('rechaza un conteo negativo', () => {
    expect(() =>
      open(0).close({
        counted: Money.fromCents(-1),
        totals: CashTotals.zero(),
        closedById: USER,
        now: NOW,
        differenceThreshold: THRESHOLD,
      }),
    ).toThrow(/negativo/);
  });

  it('una sesion cerrada no admite ventas nuevas', () => {
    const session = open(0);
    session.close({
      counted: Money.zero(),
      totals: CashTotals.zero(),
      closedById: USER,
      now: NOW,
      differenceThreshold: THRESHOLD,
    });
    expect(() => session.assertOpen()).toThrow(ConflictError);
  });

  it('el corte X informa sin cerrar', () => {
    const session = open(5_000_00);
    expect(session.peek(totals({ cashSales: 10_000_00 })).cents).toBe(15_000_00);
    expect(session.isOpen).toBe(true);
  });

  it('el cierre forzado deja constancia del motivo', () => {
    const session = open(0);
    session.pullEvents();
    session.forceClose({ closedById: USER, now: NOW, reason: 'se corto la luz' });

    expect(session.isOpen).toBe(false);
    expect(session.closingNote).toBe('CIERRE FORZADO: se corto la luz');
    expect(session.pullEvents().map((e) => e.eventType)).toEqual(['CashSessionForceClosed']);
  });

  it('sobrevive el viaje por snapshot', () => {
    const session = open(5_000_00);
    session.close({
      counted: Money.fromCents(4_000_00),
      totals: CashTotals.zero(),
      closedById: USER,
      now: NOW,
      note: 'faltante',
      differenceThreshold: THRESHOLD,
    });
    expect(CashSession.fromSnapshot(session.toSnapshot()).toSnapshot()).toEqual(
      session.toSnapshot(),
    );
  });
});

describe('CashMovement', () => {
  const movement = (type: CashMovementType, cents: number): CashMovement =>
    CashMovement.create({
      id: asId<CashMovementId>('m1'),
      sessionId: SESSION,
      type,
      amount: Money.fromCents(cents),
      reason: 'recaudacion parcial',
      userId: USER,
      now: NOW,
    });

  it('el importe se guarda positivo y el tipo define el signo', () => {
    expect(movement(CashMovementType.DEPOSIT, 10_000).signedAmount.cents).toBe(10_000);
    expect(movement(CashMovementType.WITHDRAWAL, 10_000).signedAmount.cents).toBe(-10_000);
    expect(movement(CashMovementType.EXPENSE, 10_000).signedAmount.cents).toBe(-10_000);
    expect(movement(CashMovementType.ADJUSTMENT, 10_000).signedAmount.cents).toBe(10_000);
  });

  it('rechaza importe cero o negativo', () => {
    expect(() => movement(CashMovementType.DEPOSIT, 0)).toThrow(BusinessRuleError);
    expect(() => movement(CashMovementType.DEPOSIT, -1)).toThrow(BusinessRuleError);
  });

  it('exige motivo', () => {
    expect(() =>
      CashMovement.create({
        id: asId<CashMovementId>('m1'),
        sessionId: SESSION,
        type: CashMovementType.EXPENSE,
        amount: Money.fromCents(100),
        reason: '   ',
        userId: USER,
        now: NOW,
      }),
    ).toThrow(/motivo/);
  });

  it('sobrevive el viaje por snapshot', () => {
    const m = movement(CashMovementType.WITHDRAWAL, 50_000);
    expect(CashMovement.fromSnapshot(m.toSnapshot()).toSnapshot()).toEqual(m.toSnapshot());
  });
});
