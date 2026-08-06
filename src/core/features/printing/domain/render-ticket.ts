import { EscPosBuilder } from './escpos-builder.js';
import { columnsFor, type PaperWidth, type TicketData } from './ticket-data.js';
import { buildTicketLines } from './ticket-layout.js';

export interface RenderTicketOptions {
  readonly paperWidth: PaperWidth;
  readonly copies: number;
  /** Abre el cajon de dinero al imprimir. Solo tiene sentido en el ticket de venta. */
  readonly kickCashDrawer: boolean;
}

/** Arma el buffer ESC/POS completo, listo para mandar al transporte. */
export const renderTicket = (data: TicketData, options: RenderTicketOptions): Buffer => {
  const width = columnsFor(options.paperWidth);
  const lines = buildTicketLines(data, width);

  const body = new EscPosBuilder().align('left');
  for (const line of lines) {
    body.text(line).newline();
  }
  body.newline(3);
  const bodyBuffer = body.build();
  const cutBuffer = new EscPosBuilder().cut('full').build();

  const buffers: Buffer[] = [new EscPosBuilder().init().build()];
  const copies = Math.max(1, options.copies);
  for (let i = 0; i < copies; i += 1) {
    buffers.push(bodyBuffer, cutBuffer);
  }
  // El cajon se abre una sola vez, no por copia: abrirlo dos veces por la misma
  // venta confundiria el arqueo del turno.
  if (options.kickCashDrawer) {
    buffers.push(new EscPosBuilder().cashDrawerKick().build());
  }

  return Buffer.concat(buffers);
};
