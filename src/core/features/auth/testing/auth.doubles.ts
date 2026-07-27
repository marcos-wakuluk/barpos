import type { AuditEntry } from '../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../audit/domain/ports/audit.repository.js';
import type { Page } from '../../../shared/application/repository.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { SiteId, RoleId, UserId } from '../../../shared/kernel/branded-id.js';
import type { SettingsRepository } from '../application/ports/settings.repository.js';
import type { PinHasher } from '../domain/ports/pin-hasher.js';
import type { RoleRepository } from '../domain/ports/role.repository.js';
import type { UserRepository } from '../domain/ports/user.repository.js';
import type { Pin } from '../domain/pin.vo.js';
import type { Role } from '../domain/role.entity.js';
import type { User } from '../domain/user.entity.js';

/**
 * Dobles en memoria para los casos de uso de auth.
 *
 * Los repositorios reales se prueban contra SQLite; aca lo que se verifica es
 * la logica de aplicacion, y para eso una base de datos solo agregaria lentitud
 * y ruido.
 */

export class InMemoryUserRepository implements UserRepository {
  readonly items = new Map<string, User>();
  saveCalls = 0;

  seed(...users: readonly User[]): this {
    for (const user of users) {
      this.items.set(user.id, user);
    }
    return this;
  }

  findById(id: UserId): Promise<User | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findByUsername(_siteId: SiteId, username: string): Promise<User | null> {
    const found = [...this.items.values()].find((u) => u.username === username.toLowerCase());
    return Promise.resolve(found ?? null);
  }

  listActive(): Promise<readonly User[]> {
    return Promise.resolve([...this.items.values()].filter((u) => u.isActive));
  }

  listAll(): Promise<readonly User[]> {
    return Promise.resolve([...this.items.values()]);
  }

  countActiveAdmins = (): Promise<number> => Promise.resolve(this.activeAdmins);
  activeAdmins = 1;

  existsUsername(_siteId: SiteId, username: string): Promise<boolean> {
    return Promise.resolve(
      [...this.items.values()].some((u) => u.username === username.toLowerCase()),
    );
  }

  save(user: User): Promise<void> {
    this.saveCalls += 1;
    this.items.set(user.id, user);
    return Promise.resolve();
  }
}

export class InMemoryRoleRepository implements RoleRepository {
  readonly items = new Map<string, Role>();

  seed(...roles: readonly Role[]): this {
    for (const role of roles) {
      this.items.set(role.id, role);
    }
    return this;
  }

  findById(id: RoleId): Promise<Role | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findByName(name: string): Promise<Role | null> {
    const found = [...this.items.values()].find((r) => r.name === name.toUpperCase());
    return Promise.resolve(found ?? null);
  }

  listAll(): Promise<readonly Role[]> {
    return Promise.resolve([...this.items.values()]);
  }

  save(role: Role): Promise<void> {
    this.items.set(role.id, role);
    return Promise.resolve();
  }
}

export class InMemoryAuditRepository implements AuditRepository {
  readonly entries: AuditEntry[] = [];

  append(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
    return Promise.resolve();
  }

  list(): Promise<Page<AuditEntry>> {
    return Promise.resolve({
      items: this.entries,
      total: this.entries.length,
      offset: 0,
      limit: Math.max(1, this.entries.length),
    });
  }

  actions(): string[] {
    return this.entries.map((e) => e.action);
  }
}

export class InMemorySettingsRepository implements SettingsRepository {
  readonly values = new Map<string, string>();

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.values.get(key) ?? null);
  }

  set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
    return Promise.resolve();
  }
}

/** UnitOfWork transparente: ejecuta sin transaccion real. */
export class PassthroughUnitOfWork implements UnitOfWork {
  runs = 0;

  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    return work();
  }
}

/**
 * Hasher rapido y deterministico. scrypt real tarda ~50 ms por operacion, lo
 * que convertiria esta suite en minutos. El hasher real tiene sus propios tests.
 */
export class FakePinHasher implements PinHasher {
  rehashNeeded = false;

  hash(pin: Pin): Promise<string> {
    return Promise.resolve(`fake$${pin.reveal()}`);
  }

  verify(pin: Pin, hash: string): Promise<boolean> {
    return Promise.resolve(hash === `fake$${pin.reveal()}`);
  }

  needsRehash(): boolean {
    return this.rehashNeeded;
  }
}
