import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { DeviceId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import type { CashSessionRepository } from '../../domain/ports/cash-session.repository.js';

/** Dependencias comunes a la administracion de la caja. */
export interface SessionAdminDependencies {
  readonly cashSessions: CashSessionRepository;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly siteId: SiteId;
  readonly deviceId: DeviceId;
  readonly deviceName: string;
  /** Diferencia de arqueo, en centavos, por debajo de la cual no hace falta justificar. */
  readonly differenceThresholdCents: number;
}
