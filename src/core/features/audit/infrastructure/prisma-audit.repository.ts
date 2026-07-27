import {
  normalizePagination,
  type Page,
  type Pagination,
} from '../../../shared/application/repository.js';
import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import {
  asId,
  type AuditLogId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import type { DateRange } from '../../../shared/kernel/time/date-range.js';
import type { AuditAction, AuditEntry } from '../domain/audit-entry.js';
import type { AuditRepository } from '../domain/ports/audit.repository.js';

interface AuditRow {
  id: string;
  siteId: string;
  userId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: string | null;
  ipOrDevice: string | null;
  createdAt: Date;
}

const parseMetadata = (raw: string | null): Readonly<Record<string, unknown>> | null => {
  if (raw === null) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const toEntry = (row: AuditRow): AuditEntry => ({
  id: asId<AuditLogId>(row.id),
  siteId: asId<SiteId>(row.siteId),
  userId: row.userId === null ? null : asId<UserId>(row.userId),
  action: row.action as AuditAction,
  entityType: row.entityType,
  entityId: row.entityId,
  metadata: parseMetadata(row.metadata),
  deviceName: row.ipOrDevice,
  createdAt: row.createdAt,
});

export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly context: PrismaContext) {}

  async append(entry: AuditEntry): Promise<void> {
    await this.context.client.auditLog.create({
      data: {
        id: entry.id,
        siteId: entry.siteId,
        userId: entry.userId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        metadata: entry.metadata === null ? null : JSON.stringify(entry.metadata),
        ipOrDevice: entry.deviceName,
        createdAt: entry.createdAt,
      },
    });
  }

  async list(
    siteId: SiteId,
    filters: { range?: DateRange; action?: string },
    pagination: Pagination,
  ): Promise<Page<AuditEntry>> {
    const { offset, limit } = normalizePagination(pagination);
    const where = {
      siteId,
      ...(filters.action === undefined ? {} : { action: filters.action }),
      ...(filters.range === undefined
        ? {}
        : { createdAt: { gte: filters.range.from, lt: filters.range.to } }),
    };

    const [rows, total] = await Promise.all([
      this.context.client.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.context.client.auditLog.count({ where }),
    ]);

    return { items: (rows as AuditRow[]).map(toEntry), total, offset, limit };
  }
}
