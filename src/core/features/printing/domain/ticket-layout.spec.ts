import { describe, expect, it } from 'vitest';
import { columnsFor, PaperWidth, type TicketData } from './ticket-data.js';
import { buildTicketLines, formatCents, twoColumns } from './ticket-layout.js';

describe('formatCents', () => {
  it('separa miles y usa coma decimal', () => {
    expect(formatCents(123456)).toBe('1.234,56');
  });

  it('formatea centavos exactos', () => {
    expect(formatCents(500)).toBe('5,00');
  });

  it('conserva el signo negativo', () => {
    expect(formatCents(-1000)).toBe('-10,00');
  });
});

describe('twoColumns', () => {
  it('rellena entre izquierda y derecha hasta el ancho pedido', () => {
    const line = twoColumns('Subtotal', '10,00', 20);
    expect(line).toHaveLength(20);
    expect(line.startsWith('Subtotal')).toBe(true);
    expect(line.endsWith('10,00')).toBe(true);
  });

  it('trunca la izquierda si no entra, sin perder la derecha', () => {
    const line = twoColumns('Un nombre de producto muy pero muy largo', '99,99', 20);
    expect(line).toHaveLength(20);
    expect(line.endsWith('99,99')).toBe(true);
  });
});

describe('columnsFor', () => {
  it('58mm son 32 columnas y 80mm son 48', () => {
    expect(columnsFor(PaperWidth.MM_58)).toBe(32);
    expect(columnsFor(PaperWidth.MM_80)).toBe(48);
  });
});

const baseTicket: TicketData = {
  header: 'BAR POS',
  footer: 'Gracias por su compra',
  saleNumber: 7,
  occurredAt: new Date('2026-07-27T23:30:00Z'),
  cashierName: 'Nicolas Perez',
  showTime: true,
  showCashier: true,
  lines: [
    { name: 'Fernet con cola', quantity: 2, unitCents: 250000, totalCents: 500000 },
    { name: 'Quilmes 1L', quantity: 1, unitCents: 250000, totalCents: 250000 },
  ],
  subtotalCents: 750000,
  discountCents: 0,
  totalCents: 750000,
  payments: [{ method: 'CASH', amountCents: 800000 }],
  changeCents: 50000,
};

describe('buildTicketLines', () => {
  it('ninguna linea supera el ancho del papel, en 58mm y en 80mm', () => {
    for (const width of [columnsFor(PaperWidth.MM_58), columnsFor(PaperWidth.MM_80)]) {
      const lines = buildTicketLines(baseTicket, width);
      for (const line of lines) {
        expect(line.length).toBeLessThanOrEqual(width);
      }
    }
  });

  it('incluye numero de venta, items, total y vuelto', () => {
    const lines = buildTicketLines(baseTicket, 32).join('\n');
    expect(lines).toContain('Venta #7');
    expect(lines).toContain('Fernet con cola');
    expect(lines).toContain('TOTAL');
    expect(lines).toContain('7.500,00');
    expect(lines).toContain('Vuelto');
    expect(lines).toContain('500,00');
  });

  it('omite el descuento cuando es cero', () => {
    const lines = buildTicketLines(baseTicket, 32);
    expect(lines.some((l) => l.includes('Descuento'))).toBe(false);
  });

  it('muestra el descuento cuando es distinto de cero', () => {
    const withDiscount: TicketData = { ...baseTicket, discountCents: 5000, totalCents: 745000 };
    const lines = buildTicketLines(withDiscount, 32);
    expect(lines.some((l) => l.includes('Descuento'))).toBe(true);
  });

  it('respeta showTime y showCashier en false', () => {
    const minimal: TicketData = { ...baseTicket, showTime: false, showCashier: false };
    const lines = buildTicketLines(minimal, 32).join('\n');
    expect(lines).not.toContain('Nicolas Perez');
  });

  it('sin header ni footer, no agrega esas secciones', () => {
    const bare: TicketData = { ...baseTicket, header: '', footer: '' };
    const lines = buildTicketLines(bare, 32);
    expect(lines[0]).not.toBe('');
    expect(lines.join('\n')).not.toContain('Gracias por su compra');
  });
});
