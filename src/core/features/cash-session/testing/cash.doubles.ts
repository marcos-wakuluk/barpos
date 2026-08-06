import type { AuditEntry } from '../../audit/domain/audit-entry.js';
import type { AuditRepository } from '../../audit/domain/ports/audit.repository.js';
import type { Page } from '../../../shared/application/repository.js';
import type { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import type { CashSessionId, DeviceId } from '../../../shared/kernel/branded-id.js';
import type { CashMovement } from '../domain/cash-movement.entity.js';
import type { CashSession } from '../domain/cash-session.entity.js';
import { CashTotals } from '../domain/cash-totals.vo.js';
import type { CashSessionRepository } from '../domain/ports/cash-session.repository.js';

export class InMemoryCashSessionRepository implements CashSessionRepository {
  readonly items = new Map<string, CashSession>();
  readonly movements: CashMovement[] = [];
  saveCalls = 0;
  totals = CashTotals.zero();

  seed(...sessions: readonly CashSession[]): this {
    for (const session of sessions) {
      this.items.set(session.id, session);
    }
    return this;
  }

  findById(id: CashSessionId): Promise<CashSession | null> {
    return Promise.resolve(this.items.get(id) ?? null);
  }

  findOpenByDevice(deviceId: DeviceId): Promise<CashSession | null> {
    const found = [...this.items.values()].find((s) => s.deviceId === deviceId && s.isOpen);
    return Promise.resolve(found ?? null);
  }

  findOrphanSessions(): Promise<readonly CashSession[]> {
    return Promise.resolve([...this.items.values()].filter((s) => s.isOpen));
  }

  nextSessionNumber(): Promise<number> {
    return Promise.resolve(this.items.size + 1);
  }

  totalsOf(): Promise<CashTotals> {
    return Promise.resolve(this.totals);
  }

  listMovements(sessionId: CashSessionId): Promise<readonly CashMovement[]> {
    return Promise.resolve(this.movements.filter((m) => m.sessionId === sessionId));
  }

  save(session: CashSession): Promise<void> {
    this.saveCalls += 1;
    this.items.set(session.id, session);
    return Promise.resolve();
  }

  addMovement(movement: CashMovement): Promise<void> {
    this.movements.push(movement);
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

export class PassthroughUnitOfWork implements UnitOfWork {
  runs = 0;

  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs += 1;
    return work();
  }
}
