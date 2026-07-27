import { describe, expect, it } from 'vitest';
import { Money } from '../../../shared/domain/money.js';
import {
  asId,
  type CashSessionId,
  type DeviceId,
  type PaymentId,
  type ProductId,
  type SaleId,
  type SaleLineId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError, ConflictError } from '../../../shared/kernel/errors.js';
import { Payment, PaymentMethod } from './payment.vo.js';
import { SaleLine } from './sale-line.vo.js';
import { Sale, SaleStatus, SaleType, type SaleIdentity } from './sale.entity.js';

const NOW = new Date('2026-07-27T23:15:00Z');
const USER = asId<UserId>('u1');

const identity = (over: Partial<SaleIdentity> = {}): SaleIdentity => ({
  id: asId<SaleId>('sale-1'),
  siteId: asId<SiteId>('s1'),
  deviceId: asId<DeviceId>('d1'),
  sessionId: asId<CashSessionId>('cs1'),
  saleNumber: 145,
  businessDate: new Date('2026-07-27T00:00:00Z'),
  cashierId: USER,
  ...over,
});

const line = (over: Partial<Parameters<typeof SaleLine.create>[0]> = {}): SaleLine =>
  SaleLine.create({
    id: asId<SaleLineId>('l1'),
    productId: asId<ProductId>('p1'),
    productName: 'Fernet con Coca',
    categoryName: 'Tragos',
    unitPrice: Money.fromCents(650_000),
    quantity: 1,
    ...over,
  });

const cash = (cents: number, tendered?: number): Payment =>
  Payment.create({
    id: asId<PaymentId>('pay1'),
    method: PaymentMethod.CASH,
    amount: Money.fromCents(cents),
    ...(tendered === undefined ? {} : { tendered: Money.fromCents(tendered) }),
  });

describe('SaleLine', () => {
  it('el total es precio por cantidad menos descuento', () => {
    expect(line({ quantity: 3, discount: Money.fromCents(50_000) }).total.cents).toBe(1_900_000);
  });

  it.each([[0], [-1], [1.5]])('rechaza la cantidad %s', (quantity) => {
    expect(() => line({ quantity })).toThrow(BusinessRuleError);
  });

  it('rechaza un descuento mayor al importe de la linea', () => {
    expect(() => line({ discount: Money.fromCents(650_001) })).toThrow(/descuento/);
  });

  it('acepta un descuento igual al importe: cortesia', () => {
    expect(line({ discount: Money.fromCents(650_000) }).total.isZero()).toBe(true);
  });

  it('rechaza un descuento negativo', () => {
    expect(() => line({ discount: Money.fromCents(-1) })).toThrow(BusinessRuleError);
  });

  it('guarda los datos del producto copiados, no referenciados', () => {
    const l = line();
    expect(l.productName).toBe('Fernet con Coca');
    expect(l.categoryName).toBe('Tragos');
    expect(l.unitPrice.cents).toBe(650_000);
  });

  it('sobrevive el viaje por snapshot', () => {
    const l = line({ quantity: 2, discount: Money.fromCents(1000) });
    expect(SaleLine.fromSnapshot(l.toSnapshot()).toSnapshot()).toEqual(l.toSnapshot());
  });
});

describe('Payment', () => {
  it('calcula el vuelto', () => {
    const p = cash(650_000, 1_000_000);
    expect(p.change?.cents).toBe(350_000);
  });

  it('sin efectivo entregado no hay vuelto', () => {
    expect(cash(650_000).change).toBeNull();
  });

  it('rechaza entregar menos que el importe', () => {
    expect(() => cash(650_000, 600_000)).toThrow(/efectivo entregado/);
  });

  it('distingue efectivo de medios electronicos', () => {
    expect(cash(100).isCash).toBe(true);
    expect(
      Payment.create({
        id: asId<PaymentId>('p2'),
        method: PaymentMethod.CARD_DEBIT,
        amount: Money.fromCents(100),
      }).isCash,
    ).toBe(false);
  });
});

describe('Sale · registro', () => {
  it('registra una venta de un toque', () => {
    const sale = Sale.register({
      identity: identity(),
      lines: [line()],
      payments: [cash(650_000)],
      now: NOW,
      clientRequestId: 'req-1',
    });

    expect(sale.total.cents).toBe(650_000);
    expect(sale.status).toBe(SaleStatus.COMPLETED);
    expect(sale.type).toBe(SaleType.SALE);
    expect(sale.clientRequestId).toBe('req-1');
  });

  it('el total es la suma de las lineas', () => {
    const sale = Sale.register({
      identity: identity(),
      lines: [
        line({ id: asId<SaleLineId>('l1'), quantity: 3 }),
        line({ id: asId<SaleLineId>('l2'), unitPrice: Money.fromCents(300_000), quantity: 2 }),
      ],
      payments: [cash(2_550_000)],
      now: NOW,
    });

    expect(sale.subtotal.cents).toBe(2_550_000);
    expect(sale.total.cents).toBe(2_550_000);
  });

  it('rechaza una venta sin lineas', () => {
    expect(() =>
      Sale.register({ identity: identity(), lines: [], payments: [], now: NOW }),
    ).toThrow(/al menos un producto/);
  });

  it('rechaza que lo pagado no coincida con el total', () => {
    expect(() =>
      Sale.register({
        identity: identity(),
        lines: [line()],
        payments: [cash(600_000)],
        now: NOW,
      }),
    ).toThrow(/no coincide/);
  });

  it('acepta pago dividido entre varios medios', () => {
    const sale = Sale.register({
      identity: identity(),
      lines: [line()],
      payments: [
        cash(400_000),
        Payment.create({
          id: asId<PaymentId>('pay2'),
          method: PaymentMethod.QR,
          amount: Money.fromCents(250_000),
        }),
      ],
      now: NOW,
    });

    expect(sale.total.cents).toBe(650_000);
    expect(sale.cashTotal.cents).toBe(400_000);
  });

  it('emite SaleRegistered', () => {
    const sale = Sale.register({
      identity: identity(),
      lines: [line()],
      payments: [cash(650_000)],
      now: NOW,
    });

    const [event] = sale.pullEvents();
    expect(event?.eventType).toBe('SaleRegistered');
    expect(event?.payload).toMatchObject({ totalCents: 650_000, saleNumber: 145 });
  });
});

describe('Sale · anulacion', () => {
  const registered = (): Sale =>
    Sale.register({
      identity: identity(),
      lines: [line()],
      payments: [cash(650_000)],
      now: NOW,
    });

  const voidOf = (sale: Sale): Sale =>
    sale.voidWith({
      identity: identity({ id: asId<SaleId>('sale-2'), saleNumber: 146 }),
      reason: 'error del cajero',
      authorizedById: asId<UserId>('u2'),
      now: NOW,
      lineIds: [asId<SaleLineId>('l1-void')],
      paymentIds: [asId<PaymentId>('pay1-void')],
    });

  it('genera una contrapartida con importes negativos', () => {
    const original = registered();
    const anulacion = voidOf(original);

    expect(anulacion.type).toBe(SaleType.VOID);
    expect(anulacion.total.cents).toBe(-650_000);
    expect(anulacion.voidsSaleId).toBe(original.id);
    expect(anulacion.voidReason).toBe('error del cajero');
    expect(anulacion.authorizedById).toBe('u2');
  });

  it('marca la original como anulada sin tocar sus importes', () => {
    const original = registered();
    voidOf(original);

    expect(original.isVoided).toBe(true);
    expect(original.total.cents).toBe(650_000);
    expect(original.lines).toHaveLength(1);
  });

  it('la suma del libro queda en cero tras anular', () => {
    const original = registered();
    const anulacion = voidOf(original);
    expect(original.total.plus(anulacion.total).isZero()).toBe(true);
  });

  it('la anulacion tambien revierte el efectivo del cajon', () => {
    expect(voidOf(registered()).cashTotal.cents).toBe(-650_000);
  });

  it('rechaza anular dos veces', () => {
    const original = registered();
    voidOf(original);
    expect(() => voidOf(original)).toThrow(ConflictError);
  });

  it('rechaza anular una anulacion', () => {
    const anulacion = voidOf(registered());
    expect(() => voidOf(anulacion)).toThrow(/no se puede anular/);
  });

  it('exige motivo', () => {
    expect(() =>
      registered().voidWith({
        identity: identity({ id: asId<SaleId>('sale-2') }),
        reason: '   ',
        authorizedById: asId<UserId>('u2'),
        now: NOW,
        lineIds: [],
        paymentIds: [],
      }),
    ).toThrow(/motivo/);
  });

  it('emite SaleVoided con ambos usuarios', () => {
    const anulacion = voidOf(registered());
    const [event] = anulacion.pullEvents();

    expect(event?.eventType).toBe('SaleVoided');
    expect(event?.payload).toMatchObject({ authorizedById: 'u2', totalCents: -650_000 });
  });

  it('sobrevive el viaje por snapshot', () => {
    const anulacion = voidOf(registered());
    expect(Sale.fromSnapshot(anulacion.toSnapshot()).toSnapshot()).toEqual(anulacion.toSnapshot());
  });
});
