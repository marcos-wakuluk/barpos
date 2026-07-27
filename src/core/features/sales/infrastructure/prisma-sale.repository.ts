import {
  normalizePagination,
  type Page,
  type Pagination,
} from '../../../shared/application/repository.js';
import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { SaleWithRelationsRow } from '../../../shared/infrastructure/prisma/rows.js';
import type { CashSessionId, SaleId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { SaleRepository } from '../domain/ports/sale.repository.js';
import { SaleStatus, type Sale } from '../domain/sale.entity.js';
import { fromSale, toSale } from './sale.mappers.js';

const WITH_RELATIONS = { lines: true, payments: true } as const;

/** En un create anidado la relacion la establece Prisma: mandar saleId es un error. */
const withoutSaleId = <T extends { saleId: string }>({
  saleId: _saleId,
  ...rest
}: T): Omit<T, 'saleId'> => rest;

export class PrismaSaleRepository implements SaleRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: SaleId): Promise<Sale | null> {
    const row: SaleWithRelationsRow | null = await this.context.client.sale.findUnique({
      where: { id },
      include: WITH_RELATIONS,
    });
    return row === null ? null : toSale(row);
  }

  /**
   * Idempotencia del camino critico: si el renderer reintenta el IPC, se devuelve
   * la venta que ya existe en vez de cobrar dos veces. La garantia dura es el
   * indice unico de la base; esto solo evita el error visible.
   */
  async findByClientRequestId(clientRequestId: string): Promise<Sale | null> {
    const row: SaleWithRelationsRow | null = await this.context.client.sale.findUnique({
      where: { clientRequestId },
      include: WITH_RELATIONS,
    });
    return row === null ? null : toSale(row);
  }

  /** Se llama DENTRO de la transaccion de la venta: sin eso, dos cajas colisionan. */
  async nextSaleNumber(sessionId: CashSessionId): Promise<number> {
    const result = await this.context.client.sale.aggregate({
      where: { sessionId },
      _max: { saleNumber: true },
    });
    return (result._max.saleNumber ?? 0) + 1;
  }

  async listBySession(sessionId: CashSessionId, pagination: Pagination): Promise<Page<Sale>> {
    const { offset, limit } = normalizePagination(pagination);
    const [rows, total] = await Promise.all([
      this.context.client.sale.findMany({
        where: { sessionId },
        include: WITH_RELATIONS,
        orderBy: { occurredAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.context.client.sale.count({ where: { sessionId } }),
    ]);

    return { items: (rows as SaleWithRelationsRow[]).map(toSale), total, offset, limit };
  }

  async listByRange(siteId: SiteId, range: DateRange, pagination: Pagination): Promise<Page<Sale>> {
    const { offset, limit } = normalizePagination(pagination);
    const where = { siteId, occurredAt: { gte: range.from, lt: range.to } };

    const [rows, total] = await Promise.all([
      this.context.client.sale.findMany({
        where,
        include: WITH_RELATIONS,
        orderBy: { occurredAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.context.client.sale.count({ where }),
    ]);

    return { items: (rows as SaleWithRelationsRow[]).map(toSale), total, offset, limit };
  }

  /** Alta en un solo INSERT anidado: la venta y sus lineas entran juntas o no entran. */
  async insert(sale: Sale): Promise<void> {
    const { sale: header, lines, payments } = fromSale(sale);

    await this.context.client.sale.create({
      data: {
        ...header,
        lines: { create: lines.map(withoutSaleId) },
        payments: { create: payments.map(withoutSaleId) },
      },
    });
  }

  /** Unico cambio permitido sobre una venta existente (ADR-006). */
  async markVoided(id: SaleId): Promise<void> {
    await this.context.client.sale.update({
      where: { id },
      data: { status: SaleStatus.VOIDED },
    });
  }
}
