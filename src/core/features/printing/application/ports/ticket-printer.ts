/**
 * Puerto de transporte de impresion (ADR-008). Detras: spooler de Windows,
 * USB/serie, red TCP:9100, o nulo/archivo para desarrollo y el modo "sin
 * impresora". El caso de uso no sabe cual esta activo.
 */
export interface TicketPrinter {
  send(payload: Buffer): Promise<void>;
}
