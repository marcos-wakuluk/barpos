/** Clave en `settings`: `'true'` una vez que el asistente de primera configuracion termino. */
export const ONBOARDING_COMPLETED_KEY = 'onboarding.completed';

export interface OnboardingStatus {
  readonly completed: boolean;
  readonly siteName: string;
}
