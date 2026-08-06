import type { TicketData, TicketLineData } from './ticket-data.js';

/** Formato de dinero para texto plano de ticket: sin simbolo de moneda, con miles y coma decimal. */
export const formatCents = (cents: number): string => {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const units = Math.floor(abs / 100);
  const decimals = (abs % 100).toString().padStart(2, '0');
  const withThousands = units.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${withThousands},${decimals}`;
};

/** Repite un caracter hasta llenar el ancho: separador visual entre secciones. */
export const ruler = (width: number, char = '-'): string => char.repeat(width);

/**
 * Une un texto a la izquierda y otro a la derecha en una sola linea de ancho
 * fijo. Si no entran, el de la izquierda se trunca: el precio nunca se pierde,
 * el nombre si hace falta si.
 */
export const twoColumns = (left: string, right: string, width: number): string => {
  const rightPart = right.length >= width ? right.slice(0, width) : right;
  const leftWidth = Math.max(0, width - rightPart.length);
  const leftPart =
    left.length > leftWidth ? left.slice(0, Math.max(0, leftWidth - 1)).trimEnd() : left;
  return leftPart.padEnd(leftWidth) + rightPart;
};

const centered = (text: string, width: number): string => {
  if (text.length >= width) {
    return text.slice(0, width);
  }
  const padding = width - text.length;
  const left = Math.floor(padding / 2);
  return ' '.repeat(left) + text + ' '.repeat(padding - left);
};

const lineForItem = (line: TicketLineData, width: number): string => {
  const qty = `${line.quantity.toString()}x `;
  const left = `${qty}${line.name}`;
  return twoColumns(left, formatCents(line.totalCents), width);
};

/**
 * Arma el ticket como lineas de texto plano, ya recortadas al ancho del
 * papel. El generador ESC/POS solo tiene que escribirlas: toda la decision de
 * layout vive aca, donde se puede testear sin tocar bytes.
 */
export const buildTicketLines = (data: TicketData, width: number): string[] => {
  const out: string[] = [];

  if (data.header.trim().length > 0) {
    for (const line of data.header.split('\n')) {
      out.push(centered(line, width));
    }
    out.push(ruler(width));
  }

  out.push(centered(`Venta #${data.saleNumber}`, width));
  if (data.showTime) {
    out.push(centered(data.occurredAt.toLocaleString('es-AR'), width));
  }
  if (data.showCashier) {
    out.push(centered(data.cashierName, width));
  }
  out.push(ruler(width));

  for (const line of data.lines) {
    out.push(lineForItem(line, width));
  }
  out.push(ruler(width));

  out.push(twoColumns('Subtotal', formatCents(data.subtotalCents), width));
  if (data.discountCents !== 0) {
    out.push(twoColumns('Descuento', formatCents(-Math.abs(data.discountCents)), width));
  }
  out.push(twoColumns('TOTAL', formatCents(data.totalCents), width));
  out.push(ruler(width));

  for (const payment of data.payments) {
    out.push(twoColumns(payment.method, formatCents(payment.amountCents), width));
  }
  if (data.changeCents > 0) {
    out.push(twoColumns('Vuelto', formatCents(data.changeCents), width));
  }

  if (data.footer.trim().length > 0) {
    out.push(ruler(width));
    for (const line of data.footer.split('\n')) {
      out.push(centered(line, width));
    }
  }

  return out;
};
