/** Puerto de ajustes clave-valor. Tabla `settings`. */
export interface SettingsRepository {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export const SettingKey = {
  /** `false` mientras el administrador siga con el PIN generado en la instalacion. */
  ADMIN_PIN_ROTATED: 'security.adminPinRotated',
} as const;
