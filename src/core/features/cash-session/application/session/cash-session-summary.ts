import type { CashSessionId } from '../../../../shared/kernel/branded-id.js';
import type { CashSession } from '../../domain/cash-session.entity.js';

export interface CashSessionSummary {
  readonly id: CashSessionId;
  readonly sessionNumber: number;
  readonly businessDate: Date;
  readonly status: 'OPEN' | 'CLOSED';
  readonly openedAt: Date;
  readonly openingCents: number;
}

export const toCashSessionSummary = (session: CashSession): CashSessionSummary => ({
  id: session.id,
  sessionNumber: session.sessionNumber,
  businessDate: session.businessDate,
  status: session.status,
  openedAt: session.openedAt,
  openingCents: session.openingFloat.cents,
});
