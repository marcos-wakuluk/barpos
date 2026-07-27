import type {
  CashMovementRow,
  CashSessionRow,
} from '../../../shared/infrastructure/prisma/rows.js';
import {
  asId,
  type CashMovementId,
  type CashSessionId,
  type DeviceId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { CashMovement, CashMovementType } from '../domain/cash-movement.entity.js';
import { CashSession, CashSessionStatus } from '../domain/cash-session.entity.js';

/**
 * SQLite no soporta enums de Prisma, asi que las columnas son TEXT. La conversion
 * segura al tipo del dominio se hace aca, en el unico borde donde puede entrar
 * un valor inesperado.
 */
const toStatus = (raw: string): CashSessionStatus =>
  raw === CashSessionStatus.CLOSED ? CashSessionStatus.CLOSED : CashSessionStatus.OPEN;

const MOVEMENT_TYPES = new Set<string>(Object.values(CashMovementType));

const toMovementType = (raw: string): CashMovementType =>
  MOVEMENT_TYPES.has(raw) ? (raw as CashMovementType) : CashMovementType.ADJUSTMENT;

export const toCashSession = (row: CashSessionRow): CashSession =>
  CashSession.fromSnapshot({
    id: asId<CashSessionId>(row.id),
    siteId: asId<SiteId>(row.siteId),
    deviceId: asId<DeviceId>(row.deviceId),
    sessionNumber: row.sessionNumber,
    businessDate: row.businessDate,
    status: toStatus(row.status),
    openedById: asId<UserId>(row.openedById),
    openedAt: row.openedAt,
    openingCents: row.openingCents,
    closedById: row.closedById === null ? null : asId<UserId>(row.closedById),
    closedAt: row.closedAt,
    countedCents: row.countedCents,
    expectedCents: row.expectedCents,
    differenceCents: row.differenceCents,
    closingNote: row.closingNote,
  });

export const fromCashSession = (session: CashSession): CashSessionRow => {
  const s = session.toSnapshot();
  return {
    id: s.id,
    siteId: s.siteId,
    deviceId: s.deviceId,
    sessionNumber: s.sessionNumber,
    businessDate: s.businessDate,
    status: s.status,
    openedById: s.openedById,
    openedAt: s.openedAt,
    openingCents: s.openingCents,
    closedById: s.closedById,
    closedAt: s.closedAt,
    countedCents: s.countedCents,
    expectedCents: s.expectedCents,
    differenceCents: s.differenceCents,
    closingNote: s.closingNote,
  };
};

export const toCashMovement = (row: CashMovementRow): CashMovement =>
  CashMovement.fromSnapshot({
    id: asId<CashMovementId>(row.id),
    sessionId: asId<CashSessionId>(row.sessionId),
    type: toMovementType(row.type),
    amountCents: row.amountCents,
    reason: row.reason,
    userId: asId<UserId>(row.userId),
    createdAt: row.createdAt,
  });

export const fromCashMovement = (movement: CashMovement): CashMovementRow => {
  const s = movement.toSnapshot();
  return {
    id: s.id,
    sessionId: s.sessionId,
    type: s.type,
    amountCents: s.amountCents,
    reason: s.reason,
    userId: s.userId,
    createdAt: s.createdAt,
  };
};
