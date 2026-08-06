import type { CategoryRepository } from '../../../catalog/domain/ports/category.repository.js';
import type { ProductRepository } from '../../../catalog/domain/ports/product.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { DeviceId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import type { CashSessionRepository } from '../../../cash-session/domain/ports/cash-session.repository.js';
import type { SaleRepository } from '../../domain/ports/sale.repository.js';

export interface RegisterSaleDependencies {
  readonly sales: SaleRepository;
  readonly cashSessions: CashSessionRepository;
  readonly products: ProductRepository;
  readonly categories: CategoryRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly siteId: SiteId;
  readonly deviceId: DeviceId;
}
