import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import type { CashSessionRepository } from '../../../cash-session/domain/ports/cash-session.repository.js';
import type { ProductRepository } from '../../../catalog/domain/ports/product.repository.js';
import type { SaleRepository } from '../../domain/ports/sale.repository.js';
import type { Clock } from '../../../../shared/kernel/clock.js';

export interface VoidSaleDependencies {
  readonly sales: SaleRepository;
  readonly cashSessions: CashSessionRepository;
  readonly products: ProductRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
}
