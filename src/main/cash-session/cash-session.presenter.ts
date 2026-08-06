import type { CashSessionSummary } from '@core/features/cash-session/application/session/cash-session-summary.js';
import type { MovementSummary } from '@core/features/cash-session/application/movements/add-movement.usecase.js';
import type { CashSessionSummaryDto, MovementSummaryDto } from '@contracts/dto/cash-session.dto.js';

export const toCashSessionDto = (session: CashSessionSummary): CashSessionSummaryDto => ({
  id: session.id,
  sessionNumber: session.sessionNumber,
  businessDate: session.businessDate.toISOString(),
  status: session.status,
  openedAt: session.openedAt.toISOString(),
  openingCents: session.openingCents,
});

export const toMovementDto = (movement: MovementSummary): MovementSummaryDto => ({
  id: movement.id,
  type: movement.type,
  amountCents: movement.amountCents,
  reason: movement.reason,
  createdAt: movement.createdAt.toISOString(),
});
