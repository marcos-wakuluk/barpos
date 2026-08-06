import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import type { CategoryRepository } from '../../domain/ports/category.repository.js';
import type { ProductRepository } from '../../domain/ports/product.repository.js';

/** Dependencias comunes a la administracion de categorias. */
export interface CategoryAdminDependencies {
  readonly categories: CategoryRepository;
  readonly products: ProductRepository;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly siteId: SiteId;
  readonly deviceName: string;
}
