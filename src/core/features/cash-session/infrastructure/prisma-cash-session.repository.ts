import { Money } from '../../../shared/domain/money.js';
import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type {
  CashMovementRow,
  CashSessionRow,
} from '../../../shared/infrastructure/prisma/rows.js';
import type { CashSessionId, DeviceId, SiteId } from '../../../shared/kernel/branded-id.js';
import type { CashMovement } from '../domain/cash-movement.entity.js';
import { CashSessionStatus, type CashSession } from '../domain/cash-session.entity.js';
import { CashTotals } from '../domain/cash-totals.vo.js';
import type { CashSessionRepository } from '../domain/ports/cash-session.repository.js';
import {
  fromCashMovement,
  fromCashSession,
  toCashMovement,
  toCashSession,
} from './cash.mappers.js';

interface TotalsRow {
  cashSales: number | bigint | null;
  cashVoids: number | bigint | null;
  deposits: number | bigint | null;
  withdrawals: number | bigint | null;
  expenses: number | bigint | null;
}

const cents = (value: number | bigint | null): Money => Money.fromCents(Number(value ?? 0));

export class PrismaCashSessionRepository implements CashSessionRepository {
  constructor(private readonly context: PrismaContext) {}

  async findById(id: CashSessionId): Promise<CashSession | null> {
    const row: CashSessionRow | null = await this.context.client.cashSession.findUnique({
      where: { id },
    });
    return row === null ? null : toCashSession(row);
  }

  async findOpenByDevice(deviceId: DeviceId): Promise<CashSession | null> {
    const row: CashSessionRow | null = await this.context.client.cashSession.findFirst({
      where: { deviceId, status: CashSessionStatus.OPEN },
    });
    return row === null ? null : toCashSession(row);
  }

  /** Sesiones que quedaron abiertas de noches anteriores: crash, corte de luz. */
  async findOrphanSessions(
    siteId: SiteId,
    beforeBusinessDate: Date,
  ): Promise<readonly CashSession[]> {
    const rows: CashSessionRow[] = await this.context.client.cashSession.findMany({
      where: {
        siteId,
        status: CashSessionStatus.OPEN,
        businessDate: { lt: beforeBusinessDate },
      },
      orderBy: { businessDate: 'asc' },
    });
    return rows.map(toCashSession);
  }

  async nextSessionNumber(deviceId: DeviceId): Promise<number> {
    const result = await this.context.client.cashSession.aggregate({
      where: { deviceId },
      _max: { sessionNumber: true },
    });
    return (result._max.sessionNumber ?? 0) + 1;
  }

  /**
   * Totales por consulta agregada (CQRS-lite).
   *
   * Reconstruir 1.500 agregados Sale para sumar seria absurdo. Las anulaciones
   * ya vienen con importe negativo, asi que `cashVoids` se calcula aparte y se
   * devuelve en positivo: la formula del dominio es la que decide como restarlo.
   */
  async totalsOf(sessionId: CashSessionId): Promise<CashTotals> {
    const [totals] = await this.context.client.$queryRaw<TotalsRow[]>`
      SELECT
        (SELECT COALESCE(SUM(p.amountCents), 0)
           FROM payments p JOIN sales s ON s.id = p.saleId
          WHERE s.sessionId = ${sessionId} AND p.method = 'CASH' AND s.type = 'SALE') AS cashSales,
        (SELECT COALESCE(-SUM(p.amountCents), 0)
           FROM payments p JOIN sales s ON s.id = p.saleId
          WHERE s.sessionId = ${sessionId} AND p.method = 'CASH' AND s.type = 'VOID') AS cashVoids,
        (SELECT COALESCE(SUM(amountCents), 0) FROM cash_movements
          WHERE sessionId = ${sessionId} AND type IN ('DEPOSIT', 'ADJUSTMENT')) AS deposits,
        (SELECT COALESCE(SUM(amountCents), 0) FROM cash_movements
          WHERE sessionId = ${sessionId} AND type = 'WITHDRAWAL') AS withdrawals,
        (SELECT COALESCE(SUM(amountCents), 0) FROM cash_movements
          WHERE sessionId = ${sessionId} AND type = 'EXPENSE') AS expenses
    `;

    return CashTotals.of({
      cashSales: cents(totals?.cashSales ?? 0),
      cashVoids: cents(totals?.cashVoids ?? 0),
      deposits: cents(totals?.deposits ?? 0),
      withdrawals: cents(totals?.withdrawals ?? 0),
      expenses: cents(totals?.expenses ?? 0),
    });
  }

  async listMovements(sessionId: CashSessionId): Promise<readonly CashMovement[]> {
    const rows: CashMovementRow[] = await this.context.client.cashMovement.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toCashMovement);
  }

  async save(session: CashSession): Promise<void> {
    const data = fromCashSession(session);
    await this.context.client.cashSession.upsert({
      where: { id: data.id },
      create: data,
      update: {
        status: data.status,
        closedById: data.closedById,
        closedAt: data.closedAt,
        countedCents: data.countedCents,
        expectedCents: data.expectedCents,
        differenceCents: data.differenceCents,
        closingNote: data.closingNote,
      },
    });
  }

  async addMovement(movement: CashMovement): Promise<void> {
    await this.context.client.cashMovement.create({ data: fromCashMovement(movement) });
  }
}
