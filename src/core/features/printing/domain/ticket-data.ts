/**
 * Datos ya resueltos para armar un ticket. Deliberadamente ajeno al agregado
 * `Sale`: el motor de layout no deberia conocer el dominio de ventas, solo
 * texto y numeros. Quien arma esto (la aplicacion) es quien traduce.
 */
export interface TicketLineData {
  readonly name: string;
  readonly quantity: number;
  readonly unitCents: number;
  readonly totalCents: number;
}

export interface TicketPaymentData {
  readonly method: string;
  readonly amountCents: number;
}

export interface TicketData {
  readonly header: string;
  readonly footer: string;
  readonly saleNumber: number;
  readonly occurredAt: Date;
  readonly cashierName: string;
  readonly showTime: boolean;
  readonly showCashier: boolean;
  readonly lines: readonly TicketLineData[];
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly totalCents: number;
  readonly payments: readonly TicketPaymentData[];
  readonly changeCents: number;
}

export const PaperWidth = { MM_58: 'MM_58', MM_80: 'MM_80' } as const;
export type PaperWidth = (typeof PaperWidth)[keyof typeof PaperWidth];

/** Columnas de texto por ancho de papel (ADR-008): 32 para 58mm, 48 para 80mm. */
export const columnsFor = (width: PaperWidth): number => (width === PaperWidth.MM_80 ? 48 : 32);
