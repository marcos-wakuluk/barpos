import type { CashSessionId, DeviceId, SiteId } from '../../../../shared/kernel/branded-id.js';
import type { CashMovement } from '../cash-movement.entity.js';
import type { CashSession } from '../cash-session.entity.js';
import type { CashTotals } from '../cash-totals.vo.js';

export interface CashSessionRepository {
  findById(id: CashSessionId): Promise<CashSession | null>;
  /** La invariante "una sola sesion abierta por puesto" la garantiza un indice unico parcial. */
  findOpenByDevice(deviceId: DeviceId): Promise<CashSession | null>;
  findOrphanSessions(siteId: SiteId, beforeBusinessDate: Date): Promise<readonly CashSession[]>;
  nextSessionNumber(deviceId: DeviceId): Promise<number>;
  /** Totales por consulta agregada, no reconstruyendo ventas (CQRS-lite). */
  totalsOf(sessionId: CashSessionId): Promise<CashTotals>;
  listMovements(sessionId: CashSessionId): Promise<readonly CashMovement[]>;
  save(session: CashSession): Promise<void>;
  addMovement(movement: CashMovement): Promise<void>;
}
