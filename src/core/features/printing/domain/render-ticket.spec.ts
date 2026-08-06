import { describe, expect, it } from 'vitest';
import { PaperWidth, type TicketData } from './ticket-data.js';
import { renderTicket } from './render-ticket.js';

const DATA: TicketData = {
  header: 'BAR POS',
  footer: '',
  saleNumber: 1,
  occurredAt: new Date('2026-07-27T23:30:00Z'),
  cashierName: 'Nicolas Perez',
  showTime: false,
  showCashier: false,
  lines: [{ name: 'Fernet con cola', quantity: 1, unitCents: 250000, totalCents: 250000 }],
  subtotalCents: 250000,
  discountCents: 0,
  totalCents: 250000,
  payments: [{ method: 'CASH', amountCents: 250000 }],
  changeCents: 0,
};

describe('renderTicket', () => {
  it('arranca con ESC @ y contiene el texto del ticket', () => {
    const buffer = renderTicket(DATA, {
      paperWidth: PaperWidth.MM_58,
      copies: 1,
      kickCashDrawer: false,
    });

    expect([...buffer.subarray(0, 2)]).toEqual([0x1b, 0x40]);
    expect(buffer.toString('latin1')).toContain('Fernet con cola');
    expect(buffer.toString('latin1')).toContain('BAR POS');
  });

  it('un corte por cada copia pedida', () => {
    const one = renderTicket(DATA, {
      paperWidth: PaperWidth.MM_58,
      copies: 1,
      kickCashDrawer: false,
    });
    const two = renderTicket(DATA, {
      paperWidth: PaperWidth.MM_58,
      copies: 2,
      kickCashDrawer: false,
    });

    const countCuts = (buffer: Buffer): number => {
      let count = 0;
      for (let i = 0; i < buffer.length - 2; i += 1) {
        if (buffer[i] === 0x1d && buffer[i + 1] === 0x56 && buffer[i + 2] === 0x00) {
          count += 1;
        }
      }
      return count;
    };

    expect(countCuts(one)).toBe(1);
    expect(countCuts(two)).toBe(2);
  });

  it('abre el cajon una sola vez, sin importar la cantidad de copias', () => {
    const buffer = renderTicket(DATA, {
      paperWidth: PaperWidth.MM_58,
      copies: 3,
      kickCashDrawer: true,
    });

    let count = 0;
    for (let i = 0; i < buffer.length - 1; i += 1) {
      if (buffer[i] === 0x1b && buffer[i + 1] === 0x70) {
        count += 1;
      }
    }
    expect(count).toBe(1);
  });

  it('sin cajon configurado, no emite el comando', () => {
    const buffer = renderTicket(DATA, {
      paperWidth: PaperWidth.MM_58,
      copies: 1,
      kickCashDrawer: false,
    });

    let found = false;
    for (let i = 0; i < buffer.length - 1; i += 1) {
      if (buffer[i] === 0x1b && buffer[i + 1] === 0x70) {
        found = true;
      }
    }
    expect(found).toBe(false);
  });
});
