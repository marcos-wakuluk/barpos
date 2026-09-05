import { z } from 'zod';

export const CashSessionSummarySchema = z.object({
  id: z.string(),
  sessionNumber: z.number().int().positive(),
  businessDate: z.string(),
  status: z.enum(['OPEN', 'CLOSED']),
  openedAt: z.string(),
  openingCents: z.number().int(),
});

export const OpenCashSessionInputSchema = z.object({
  openingCents: z.number().int().nonnegative(),
});

export const CashMovementTypeSchema = z.enum(['DEPOSIT', 'WITHDRAWAL', 'EXPENSE', 'ADJUSTMENT']);

export const AddMovementInputSchema = z.object({
  type: CashMovementTypeSchema,
  amountCents: z.number().int().positive(),
  reason: z.string().min(1),
});

export const MovementSummarySchema = z.object({
  id: z.string(),
  type: CashMovementTypeSchema,
  amountCents: z.number().int(),
  reason: z.string(),
  createdAt: z.string(),
});

export const CloseCashSessionInputSchema = z.object({
  countedCents: z.number().int().nonnegative(),
  note: z.string().nullable().optional(),
});

export const CashSessionCloseResultSchema = z.object({
  sessionId: z.string(),
  expectedCents: z.number().int(),
  countedCents: z.number().int(),
  differenceCents: z.number().int(),
});

export const CashPeekSchema = z.object({
  sessionId: z.string(),
  expectedCents: z.number().int(),
  transferCents: z.number().int(),
});

export const ForceCloseSessionInputSchema = z.object({
  sessionId: z.string().min(1),
  reason: z.string().min(1),
});

export type CashSessionSummaryDto = z.infer<typeof CashSessionSummarySchema>;
export type MovementSummaryDto = z.infer<typeof MovementSummarySchema>;
