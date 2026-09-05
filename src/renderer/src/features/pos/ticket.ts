export interface LastSale {
  readonly id: string;
  readonly saleNumber: number;
  readonly totalCents: number;
  readonly voided: boolean;
  /** Metodo del primer pago de la venta (hoy siempre uno solo: CASH o TRANSFER). */
  readonly paymentMethod: string;
}

export interface TicketLine {
  readonly productId: string;
  readonly productName: string;
  readonly unitCents: number;
  readonly quantity: number;
}

export const addToTicket = (
  lines: readonly TicketLine[],
  product: { readonly id: string; readonly name: string; readonly priceCents: number },
): TicketLine[] => {
  const index = lines.findIndex((line) => line.productId === product.id);
  if (index === -1) {
    return [
      ...lines,
      {
        productId: product.id,
        productName: product.name,
        unitCents: product.priceCents,
        quantity: 1,
      },
    ];
  }
  return lines.map((line, i) => (i === index ? { ...line, quantity: line.quantity + 1 } : line));
};

export const removeLastLine = (lines: readonly TicketLine[]): TicketLine[] => {
  if (lines.length === 0) {
    return [];
  }
  const last = lines[lines.length - 1];
  if (last === undefined) {
    return [...lines];
  }
  if (last.quantity > 1) {
    return lines.map((line, i) =>
      i === lines.length - 1 ? { ...line, quantity: line.quantity - 1 } : line,
    );
  }
  return lines.slice(0, -1);
};

export const ticketTotalCents = (lines: readonly TicketLine[]): number =>
  lines.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
