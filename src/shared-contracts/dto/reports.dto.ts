import { z } from 'zod';

export const DailySummaryInputSchema = z.object({
  businessDate: z.string(),
});

export const PaymentMethodTotalSchema = z.object({
  method: z.string(),
  amountCents: z.number().int(),
});

export const RankingRowSchema = z.object({
  name: z.string(),
  quantity: z.number().int(),
  totalCents: z.number().int(),
});

export const DailySummarySchema = z.object({
  businessDate: z.string(),
  saleCount: z.number().int(),
  totalCents: z.number().int(),
  cashTotalCents: z.number().int(),
  byPaymentMethod: z.array(PaymentMethodTotalSchema),
  byCategory: z.array(RankingRowSchema),
  byProduct: z.array(RankingRowSchema),
});

export const DateRangeInputSchema = z.object({
  from: z.string(),
  to: z.string(),
});

export const RangeSummaryDaySchema = z.object({
  businessDate: z.string(),
  saleCount: z.number().int(),
  totalCents: z.number().int(),
});

export const SessionHistoryInputSchema = z.object({
  from: z.string(),
  to: z.string(),
  offset: z.number().int().nonnegative().optional(),
  limit: z.number().int().positive().optional(),
});

export const SessionHistoryRowSchema = z.object({
  sessionId: z.string(),
  sessionNumber: z.number().int(),
  businessDate: z.string(),
  openedAt: z.string(),
  closedAt: z.string().nullable(),
  expectedCents: z.number().int().nullable(),
  countedCents: z.number().int().nullable(),
  differenceCents: z.number().int().nullable(),
});

export const SessionHistoryPageSchema = z.object({
  items: z.array(SessionHistoryRowSchema),
  total: z.number().int(),
  offset: z.number().int(),
  limit: z.number().int(),
});

export const VoidRowSchema = z.object({
  saleId: z.string(),
  originalSaleId: z.string().nullable(),
  saleNumber: z.number().int(),
  totalCents: z.number().int(),
  reason: z.string().nullable(),
  authorizedByName: z.string().nullable(),
  cashierName: z.string(),
  occurredAt: z.string(),
});

export type DailySummaryDto = z.infer<typeof DailySummarySchema>;
export type SessionHistoryPageDto = z.infer<typeof SessionHistoryPageSchema>;
export type VoidRowDto = z.infer<typeof VoidRowSchema>;
