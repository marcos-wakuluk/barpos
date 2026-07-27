import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { Page, Pagination } from '../../../../shared/application/repository.js';
import type { DateRange } from '../../../../shared/kernel/time/date-range.js';
import type { AuditEntry } from '../audit-entry.js';

export interface AuditRepository {
  /** Append-only: un registro de auditoria que se puede editar no es auditoria. */
  append(entry: AuditEntry): Promise<void>;
  list(
    siteId: SiteId,
    filters: { range?: DateRange; action?: string },
    pagination: Pagination,
  ): Promise<Page<AuditEntry>>;
}
