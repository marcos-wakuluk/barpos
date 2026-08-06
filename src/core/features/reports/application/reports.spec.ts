import { describe, expect, it } from 'vitest';
import { asId, type SiteId } from '../../../shared/kernel/branded-id.js';
import { unwrap } from '../../../shared/kernel/result.js';
import { FakeReportsRepository } from '../testing/reports.doubles.js';
import { DailySummaryUseCase } from './daily-summary.usecase.js';
import { RangeSummaryUseCase } from './range-summary.usecase.js';
import { SessionHistoryUseCase } from './session-history.usecase.js';
import { VoidsReportUseCase } from './voids-report.usecase.js';

const SITE = asId<SiteId>('site-1');

describe('DailySummaryUseCase', () => {
  it('devuelve el resumen del dia', async () => {
    const repo = new FakeReportsRepository();
    repo.daily = { ...repo.daily, saleCount: 12, totalCents: 500000 };
    const use = new DailySummaryUseCase(repo, SITE);

    const result = unwrap(await use.execute({ businessDate: new Date('2026-07-27') }));
    expect(result.saleCount).toBe(12);
    expect(result.totalCents).toBe(500000);
  });
});

describe('RangeSummaryUseCase', () => {
  it('devuelve los totales por dia del rango', async () => {
    const repo = new FakeReportsRepository();
    repo.range = [{ businessDate: new Date('2026-07-27'), saleCount: 5, totalCents: 100000 }];
    const use = new RangeSummaryUseCase(repo, SITE);

    const result = unwrap(
      await use.execute({ from: new Date('2026-07-01'), to: new Date('2026-07-31') }),
    );
    expect(result).toHaveLength(1);
  });

  it('rechaza un rango invertido', async () => {
    const repo = new FakeReportsRepository();
    const use = new RangeSummaryUseCase(repo, SITE);

    await expect(
      use.execute({ from: new Date('2026-07-31'), to: new Date('2026-07-01') }),
    ).rejects.toThrow();
  });
});

describe('SessionHistoryUseCase', () => {
  it('pagina el historial de sesiones', async () => {
    const repo = new FakeReportsRepository();
    repo.sessions = [
      {
        sessionId: 's1',
        sessionNumber: 1,
        businessDate: new Date('2026-07-27'),
        openedAt: new Date('2026-07-27T20:00:00Z'),
        closedAt: new Date('2026-07-28T04:00:00Z'),
        expectedCents: 500000,
        countedCents: 498000,
        differenceCents: -2000,
      },
    ];
    const use = new SessionHistoryUseCase(repo, SITE);

    const result = unwrap(
      await use.execute({ from: new Date('2026-07-01'), to: new Date('2026-07-31') }),
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.differenceCents).toBe(-2000);
  });
});

describe('VoidsReportUseCase', () => {
  it('lista las anulaciones del rango', async () => {
    const repo = new FakeReportsRepository();
    repo.voids = [
      {
        saleId: 'void-1',
        originalSaleId: 'sale-1',
        saleNumber: 7,
        totalCents: -250000,
        reason: 'Cliente se arrepintio',
        authorizedByName: 'Encargado',
        cashierName: 'Nico',
        occurredAt: new Date('2026-07-27T23:00:00Z'),
      },
    ];
    const use = new VoidsReportUseCase(repo, SITE);

    const result = unwrap(
      await use.execute({ from: new Date('2026-07-01'), to: new Date('2026-07-31') }),
    );
    expect(result).toHaveLength(1);
  });

  it('rechaza fechas invalidas', async () => {
    const repo = new FakeReportsRepository();
    const use = new VoidsReportUseCase(repo, SITE);
    await expect(use.execute({ from: new Date('invalido'), to: new Date() })).rejects.toThrow();
  });
});
