import { DomainEventDispatcher } from '@core/shared/application/domain-event-dispatcher.js';
import { InMemoryEventBus } from '@core/shared/infrastructure/events/in-memory-event-bus.js';
import { PrismaOutboxRepository } from '@core/shared/infrastructure/prisma/prisma-outbox.repository.js';
import { PrismaSettingsRepository } from '@core/shared/infrastructure/prisma/prisma-settings.repository.js';
import { PrismaUnitOfWork } from '@core/shared/infrastructure/prisma/prisma-unit-of-work.js';
import type { Database } from '@core/shared/infrastructure/prisma/database.js';
import type { EventBus } from '@core/shared/kernel/events/event-bus.js';
import type { IdGenerator } from '@core/shared/kernel/id.js';
import type { Logger } from '@core/shared/kernel/logger.js';
import type { UnitOfWork } from '@core/shared/application/unit-of-work.js';

import { PrismaAuditRepository } from '@core/features/audit/infrastructure/prisma-audit.repository.js';
import { PrismaRoleRepository } from '@core/features/auth/infrastructure/prisma-role.repository.js';
import { PrismaUserRepository } from '@core/features/auth/infrastructure/prisma-user.repository.js';
import { ScryptPinHasher } from '@core/features/auth/infrastructure/scrypt-pin-hasher.js';
import { PrismaCategoryRepository } from '@core/features/catalog/infrastructure/prisma-category.repository.js';
import { PrismaProductRepository } from '@core/features/catalog/infrastructure/prisma-product.repository.js';
import { PrismaCashSessionRepository } from '@core/features/cash-session/infrastructure/prisma-cash-session.repository.js';
import { PrismaSaleRepository } from '@core/features/sales/infrastructure/prisma-sale.repository.js';
import { PrismaBackupRepository } from '@core/features/backup/infrastructure/prisma-backup.repository.js';
import { PrismaReportsRepository } from '@core/features/reports/infrastructure/prisma-reports.repository.js';
import { SeedRunner } from '@core/features/provisioning/seed-runner.js';

import type { AuditRepository } from '@core/features/audit/domain/ports/audit.repository.js';
import type { PinHasher } from '@core/features/auth/domain/ports/pin-hasher.js';
import type { RoleRepository } from '@core/features/auth/domain/ports/role.repository.js';
import type { UserRepository } from '@core/features/auth/domain/ports/user.repository.js';
import type { CategoryRepository } from '@core/features/catalog/domain/ports/category.repository.js';
import type { ProductRepository } from '@core/features/catalog/domain/ports/product.repository.js';
import type { CashSessionRepository } from '@core/features/cash-session/domain/ports/cash-session.repository.js';
import type { SaleRepository } from '@core/features/sales/domain/ports/sale.repository.js';
import type { BackupRepository } from '@core/features/backup/application/ports/backup.repository.js';
import type { ReportsRepository } from '@core/features/reports/application/ports/reports.repository.js';
import type { SettingsRepository } from '@core/features/auth/application/ports/settings.repository.js';

/**
 * Contenedor de dependencias del dominio.
 *
 * Es el unico lugar donde se instancian implementaciones concretas. Todo lo demas
 * recibe interfaces, y por eso cambiar Prisma por otra cosa —o correr el mismo
 * core en un servidor— es un cambio contenido en este archivo.
 *
 * No se usa una libreria de inyeccion de dependencias: con este tamano, un
 * constructor explicito es mas legible, no tiene magia y no agrega dependencias.
 */
export interface DomainContainer {
  readonly unitOfWork: UnitOfWork;
  readonly events: EventBus;
  readonly dispatcher: DomainEventDispatcher;
  readonly hasher: PinHasher;
  readonly settings: SettingsRepository;
  readonly repositories: {
    readonly users: UserRepository;
    readonly roles: RoleRepository;
    readonly categories: CategoryRepository;
    readonly products: ProductRepository;
    readonly cashSessions: CashSessionRepository;
    readonly sales: SaleRepository;
    readonly audit: AuditRepository;
    readonly reports: ReportsRepository;
    readonly backups: BackupRepository;
  };
  readonly seedRunner: SeedRunner;
}

export const createDomainContainer = (
  database: Database,
  ids: IdGenerator,
  logger: Logger,
): DomainContainer => {
  const { context, prisma } = database;

  const events = new InMemoryEventBus(logger);
  const outbox = new PrismaOutboxRepository(context, ids);
  const hasher = new ScryptPinHasher();

  return {
    unitOfWork: new PrismaUnitOfWork(prisma, context),
    events,
    dispatcher: new DomainEventDispatcher(outbox, events, logger),
    hasher,
    settings: new PrismaSettingsRepository(context),
    repositories: {
      users: new PrismaUserRepository(context),
      roles: new PrismaRoleRepository(context),
      categories: new PrismaCategoryRepository(context),
      products: new PrismaProductRepository(context),
      cashSessions: new PrismaCashSessionRepository(context),
      sales: new PrismaSaleRepository(context),
      audit: new PrismaAuditRepository(context),
      reports: new PrismaReportsRepository(context),
      backups: new PrismaBackupRepository(context),
    },
    seedRunner: new SeedRunner(context, ids, hasher, logger),
  };
};
