import type { DateRange } from '../../../../shared/kernel/time/date-range.js';
import type { CashSessionId, SaleId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Page, Pagination } from '../../../../shared/application/repository.js';
import type { Sale } from '../sale.entity.js';

/**
 * Puerto del agregado Sale.
 *
 * No hay `delete` ni `update`: las ventas son inmutables (ADR-006). `save` solo
 * inserta; lo unico que cambia de una venta existente es su estado al anularse,
 * y para eso esta `markVoided`, que deja explicito el unico cambio permitido.
 */
export interface SaleRepository {
  findById(id: SaleId): Promise<Sale | null>;
  /** Idempotencia del camino critico: la garantia real es el indice unico. */
  findByClientRequestId(clientRequestId: string): Promise<Sale | null>;
  nextSaleNumber(sessionId: CashSessionId): Promise<number>;
  listBySession(sessionId: CashSessionId, pagination: Pagination): Promise<Page<Sale>>;
  listByRange(siteId: SiteId, range: DateRange, pagination: Pagination): Promise<Page<Sale>>;
  insert(sale: Sale): Promise<void>;
  markVoided(id: SaleId): Promise<void>;
}
