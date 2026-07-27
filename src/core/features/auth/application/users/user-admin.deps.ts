import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import type { UnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import type { PinHasher } from '../../domain/ports/pin-hasher.js';
import type { RoleRepository } from '../../domain/ports/role.repository.js';
import type { UserRepository } from '../../domain/ports/user.repository.js';

/** Dependencias comunes a la administracion de usuarios. */
export interface UserAdminDependencies {
  readonly users: UserRepository;
  readonly roles: RoleRepository;
  readonly hasher: PinHasher;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly unitOfWork: UnitOfWork;
  readonly siteId: SiteId;
  readonly deviceName: string;
}
