import { z } from 'zod';

export const OnboardingStatusSchema = z.object({
  completed: z.boolean(),
  siteName: z.string(),
});

export const CompleteOnboardingInputSchema = z.object({
  siteName: z.string().min(1),
});

export type OnboardingStatusDto = z.infer<typeof OnboardingStatusSchema>;
