import { asId, type RoleId, type SiteId, type UserId } from '../../../shared/kernel/branded-id.js';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import { SystemRole } from '../domain/permissions.js';
import { Role } from '../domain/role.entity.js';
import { User } from '../domain/user.entity.js';
import {
  FakePinHasher,
  InMemoryAuditRepository,
  InMemoryRoleRepository,
  InMemorySettingsRepository,
  InMemoryUserRepository,
  PassthroughUnitOfWork,
} from './auth.doubles.js';

export const SITE = asId<SiteId>('site-1');
export const NOW = new Date('2026-07-27T23:00:00Z');

export const ROLE_IDS = {
  admin: asId<RoleId>('role-admin'),
  manager: asId<RoleId>('role-manager'),
  cashier: asId<RoleId>('role-cashier'),
  barman: asId<RoleId>('role-barman'),
};

export const buildRoles = (): Role[] => [
  Role.system(ROLE_IDS.admin, SystemRole.ADMIN),
  Role.system(ROLE_IDS.manager, SystemRole.MANAGER),
  Role.system(ROLE_IDS.cashier, SystemRole.CASHIER),
  Role.system(ROLE_IDS.barman, SystemRole.BARMAN),
];

export const buildUser = (overrides: {
  id?: string;
  username?: string;
  fullName?: string;
  pin?: string;
  roleId?: RoleId;
}): User =>
  User.create({
    id: asId<UserId>(overrides.id ?? 'user-1'),
    siteId: SITE,
    fullName: overrides.fullName ?? 'Nicolas Perez',
    username: overrides.username ?? 'nico',
    // El hasher falso guarda el PIN en claro: solo para tests.
    pinHash: `fake$${overrides.pin ?? '4071'}`,
    roleId: overrides.roleId ?? ROLE_IDS.cashier,
  });

/** Contexto completo de auth cableado con dobles. */
export const buildAuthContext = (): {
  users: InMemoryUserRepository;
  roles: InMemoryRoleRepository;
  audit: InMemoryAuditRepository;
  settings: InMemorySettingsRepository;
  hasher: FakePinHasher;
  clock: FixedClock;
  ids: SequentialIdGenerator;
  unitOfWork: PassthroughUnitOfWork;
  siteId: SiteId;
  deviceName: string;
} => ({
  users: new InMemoryUserRepository(),
  roles: new InMemoryRoleRepository().seed(...buildRoles()),
  audit: new InMemoryAuditRepository(),
  settings: new InMemorySettingsRepository(),
  hasher: new FakePinHasher(),
  clock: new FixedClock(NOW),
  ids: new SequentialIdGenerator('gen'),
  unitOfWork: new PassthroughUnitOfWork(),
  siteId: SITE,
  deviceName: 'Barra 1',
});
