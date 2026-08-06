import {
  asId,
  type DeviceId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import {
  InMemoryCategoryRepository,
  InMemoryProductRepository,
} from '../../catalog/testing/catalog.doubles.js';
import {
  buildCategories,
  buildProduct,
  CATEGORY_IDS,
} from '../../catalog/testing/catalog.fixtures.js';
import { InMemoryCashSessionRepository } from '../../cash-session/testing/cash.doubles.js';
import { CashSession } from '../../cash-session/domain/cash-session.entity.js';
import { Money } from '../../../shared/domain/money.js';
import { InMemorySaleRepository } from './sales.doubles.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';

export const SITE = asId<SiteId>('site-1');
export const DEVICE = asId<DeviceId>('device-1');
export const CASHIER = asId<UserId>('cashier-1');
export const NOW = new Date('2026-07-27T23:30:00Z');

export class PassthroughUnitOfWork implements UnitOfWork {
  runs = 0;
  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    return work();
  }
}

/** Contexto completo para RegisterSaleUseCase, con una caja ya abierta y catalogo cargado. */
export const buildRegisterSaleContext = (): {
  sales: InMemorySaleRepository;
  cashSessions: InMemoryCashSessionRepository;
  products: InMemoryProductRepository;
  categories: InMemoryCategoryRepository;
  clock: FixedClock;
  ids: SequentialIdGenerator;
  unitOfWork: PassthroughUnitOfWork;
  siteId: SiteId;
  deviceId: DeviceId;
} => {
  const categories = new InMemoryCategoryRepository().seed(...buildCategories());
  const products = new InMemoryProductRepository().seed(
    buildProduct({ id: 'product-quilmes', categoryId: CATEGORY_IDS.cervezas, priceCents: 250000 }),
  );
  const cashSessions = new InMemoryCashSessionRepository();
  cashSessions.seed(
    CashSession.open({
      id: asId('session-1'),
      siteId: SITE,
      deviceId: DEVICE,
      sessionNumber: 1,
      businessDate: new Date('2026-07-27T00:00:00Z'),
      openedById: CASHIER,
      openingFloat: Money.fromCents(500000),
      now: NOW,
    }),
  );

  return {
    sales: new InMemorySaleRepository(),
    cashSessions,
    products,
    categories,
    clock: new FixedClock(NOW),
    ids: new SequentialIdGenerator('gen'),
    unitOfWork: new PassthroughUnitOfWork(),
    siteId: SITE,
    deviceId: DEVICE,
  };
};
