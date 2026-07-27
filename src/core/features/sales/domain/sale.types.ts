import type {
  CashSessionId,
  DeviceId,
  SaleId,
  SiteId,
  UserId,
} from '../../../shared/kernel/branded-id.js';
import type { PaymentSnapshot } from './payment.vo.js';
import type { SaleLineSnapshot } from './sale-line.vo.js';

export const SaleType = { SALE: 'SALE', VOID: 'VOID' } as const;
export type SaleType = (typeof SaleType)[keyof typeof SaleType];

export const SaleStatus = { COMPLETED: 'COMPLETED', VOIDED: 'VOIDED' } as const;
export type SaleStatus = (typeof SaleStatus)[keyof typeof SaleStatus];

/** Datos que ubican la venta: quien, donde, cuando y con que numero. */
export interface SaleIdentity {
  readonly id: SaleId;
  readonly siteId: SiteId;
  readonly deviceId: DeviceId;
  readonly sessionId: CashSessionId;
  readonly saleNumber: number;
  readonly businessDate: Date;
  readonly cashierId: UserId;
}

export interface SaleSnapshot extends SaleIdentity {
  readonly type: SaleType;
  readonly status: SaleStatus;
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly totalCents: number;
  readonly occurredAt: Date;
  readonly voidsSaleId: SaleId | null;
  readonly voidReason: string | null;
  readonly authorizedById: UserId | null;
  readonly clientRequestId: string | null;
  readonly lines: readonly SaleLineSnapshot[];
  readonly payments: readonly PaymentSnapshot[];
}
