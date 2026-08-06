import { z } from 'zod';

export const PaymentMethodSchema = z.enum([
  'CASH',
  'CARD_DEBIT',
  'CARD_CREDIT',
  'TRANSFER',
  'QR',
  'VOUCHER',
  'OTHER',
]);

export const RegisterSaleLineInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
});

export const RegisterSalePaymentInputSchema = z.object({
  method: PaymentMethodSchema,
  amountCents: z.number().int().nonnegative(),
  tenderedCents: z.number().int().nonnegative().nullable().optional(),
});

export const RegisterSaleInputSchema = z.object({
  lines: z.array(RegisterSaleLineInputSchema).min(1),
  payments: z.array(RegisterSalePaymentInputSchema).min(1),
  clientRequestId: z.string().min(1),
});

export const SaleLineSummarySchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number().int(),
  unitCents: z.number().int(),
  totalCents: z.number().int(),
});

export const SalePaymentSummarySchema = z.object({
  method: z.string(),
  amountCents: z.number().int(),
});

export const SaleSummarySchema = z.object({
  id: z.string(),
  saleNumber: z.number().int(),
  totalCents: z.number().int(),
  cashTotalCents: z.number().int(),
  changeCents: z.number().int(),
  lines: z.array(SaleLineSummarySchema),
  payments: z.array(SalePaymentSummarySchema),
  occurredAt: z.string(),
});

export const VoidSaleInputSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().min(1),
});

export type SaleSummaryDto = z.infer<typeof SaleSummarySchema>;
