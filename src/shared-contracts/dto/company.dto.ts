import { z } from 'zod';

export const CompanySettingsSchema = z.object({
  name: z.string(),
  address: z.string(),
  phone: z.string(),
  taxId: z.string(),
});

export const UpdateCompanySettingsInputSchema = z.object({
  name: z.string().min(1),
  address: z.string().max(160),
  phone: z.string().max(40),
  taxId: z.string().max(40),
});

export type CompanySettingsDto = z.infer<typeof CompanySettingsSchema>;
