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
import type { SaleWithRelationsRow } from '../../../shared/infrastructure/prisma/rows.js';
import { Payment, PaymentMethod } from '../domain/payment.vo.js';
import { SaleLine } from '../domain/sale-line.vo.js';
import { Sale } from '../domain/sale.entity.js';
import { fromSale, toSale } from './sale.mappers.js';

const NOW = new Date('2026-07-27T23:15:00Z');

const sale = (): Sale =>
  Sale.register({
    identity: {
      id: asId<SaleId>('sale-1'),
      siteId: asId<SiteId>('s1'),
      deviceId: asId<DeviceId>('d1'),
      sessionId: asId<CashSessionId>('cs1'),
      saleNumber: 145,
      businessDate: new Date('2026-07-27T00:00:00Z'),
      cashierId: asId<UserId>('u1'),
    },
    lines: [
      SaleLine.create({
        id: asId<SaleLineId>('l1'),
        productId: asId<ProductId>('p1'),
        productName: 'Fernet con Coca',
        categoryName: 'Tragos',
        unitPrice: Money.fromCents(650_000),
        quantity: 2,
        lineOrder: 1,
      }),
      SaleLine.create({
        id: asId<SaleLineId>('l2'),
        productId: asId<ProductId>('p2'),
        productName: 'Coca',
        categoryName: 'Gaseosas',
        unitPrice: Money.fromCents(300_000),
        quantity: 1,
        lineOrder: 0,
      }),
    ],
    payments: [
      Payment.create({
        id: asId<PaymentId>('pay1'),
        method: PaymentMethod.CASH,
        amount: Money.fromCents(1_600_000),
        tendered: Money.fromCents(2_000_000),
      }),
    ],
    now: NOW,
    clientRequestId: 'req-1',
  });

describe('mappers de venta', () => {
  it('aplana el agregado con los totales ya calculados', () => {
    const data = fromSale(sale());

    expect(data.sale.totalCents).toBe(1_600_000);
    expect(data.sale.subtotalCents).toBe(1_600_000);
    expect(data.lines).toHaveLength(2);
    expect(data.payments[0]?.changeCents).toBe(400_000);
    expect(data.lines.every((l) => l.saleId === 'sale-1')).toBe(true);
  });

  it('el viaje de ida y vuelta preserva el agregado', () => {
    const original = sale();
    const data = fromSale(original);

    const row: SaleWithRelationsRow = {
      ...data.sale,
      lines: [...data.lines],
      payments: [...data.payments],
    };

    expect(toSale(row).toSnapshot()).toEqual(original.toSnapshot());
  });

  it('reordena las lineas por lineOrder, sin depender del orden de la base', () => {
    const data = fromSale(sale());
    const row: SaleWithRelationsRow = {
      ...data.sale,
      lines: [...data.lines].reverse(),
      payments: [...data.payments],
    };

    expect(toSale(row).lines.map((l) => l.lineOrder)).toEqual([0, 1]);
  });

  it('un medio de pago desconocido degrada a OTHER en vez de romper', () => {
    const data = fromSale(sale());
    const row: SaleWithRelationsRow = {
      ...data.sale,
      lines: [...data.lines],
      payments: [{ ...data.payments[0]!, method: 'CRIPTO' }],
    };

    expect(toSale(row).payments[0]?.method).toBe('OTHER');
  });

  it('un tipo o estado desconocido cae al valor seguro', () => {
    const data = fromSale(sale());
    const row: SaleWithRelationsRow = {
      ...data.sale,
      type: 'RARO',
      status: 'RARO',
      lines: [...data.lines],
      payments: [...data.payments],
    };

    const recovered = toSale(row);
    expect(recovered.type).toBe('SALE');
    expect(recovered.status).toBe('COMPLETED');
  });
});
