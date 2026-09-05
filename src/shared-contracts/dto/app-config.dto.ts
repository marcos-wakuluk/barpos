import { z } from 'zod';

/**
 * Configuracion de la instalacion, validada con Zod.
 *
 * OJO con `prefault` vs `default`: en Zod 4 `.default()` toma el valor de SALIDA
 * y no lo parsea, asi que `.default({})` sobre un objeto anidado devuelve `{}`
 * literal y se pierden los defaults internos. `.prefault({})` aplica el valor
 * ANTES de parsear, que es lo que hace falta aca. Lo detectaron los tests.
 *
 * Vive en shared-contracts porque la consumen las dos puntas: el main la aplica
 * y el renderer la edita en Ajustes. Cada campo tiene default, de modo que un
 * archivo editado a mano y roto nunca impida que la barra venda.
 */

export const PaperWidthSchema = z.enum(['MM_58', 'MM_80']);
export const PrinterTransportSchema = z.enum(['none', 'windows-raw', 'network', 'file']);
export const PosModeSchema = z.enum(['one-tap', 'accumulate']);
export const LogLevelSchema = z.enum(['trace', 'debug', 'info', 'warn', 'error']);
export const DeviceKindSchema = z.enum(['BAR', 'CASHIER', 'KIOSK']);
export const CurrencySchema = z.enum(['ARS', 'USD', 'EUR']);

export const DeviceConfigSchema = z.object({
  name: z.string().min(1).max(60).default('Barra 1'),
  kind: DeviceKindSchema.default('BAR'),
});

export const LocaleConfigSchema = z.object({
  language: z.literal('es-AR').default('es-AR'),
  timezone: z.string().min(1).default('America/Argentina/Buenos_Aires'),
  currency: CurrencySchema.default('ARS'),
});

export const OperationsConfigSchema = z.object({
  /** Hora de corte de la jornada operativa. Una noche de boliche cruza la medianoche. */
  dayCutoffHour: z.number().int().min(0).max(23).default(6),
  posMode: PosModeSchema.default('one-tap'),
  /** Segundos durante los que el cajero puede deshacer sin autorizacion. */
  undoWindowSeconds: z.number().int().min(0).max(600).default(60),
  /** Diferencia de arqueo, en centavos, que obliga a justificar el cierre. */
  cashDifferenceThresholdCents: z.number().int().min(0).default(100_000),
  /**
   * Minutos de inactividad antes de cerrar la sesion. `0` la desactiva.
   * 30 minutos es un equilibrio: cubre al cajero que se va, sin molestar a
   * quien atiende una barra tranquila entre tanda y tanda.
   */
  sessionIdleMinutes: z.number().int().min(0).max(480).default(30),
});

export const PrintingConfigSchema = z.object({
  transport: PrinterTransportSchema.default('none'),
  paperWidth: PaperWidthSchema.default('MM_58'),
  deviceName: z.string().default(''),
  host: z.string().default(''),
  port: z.number().int().min(1).max(65_535).default(9100),
  copies: z.number().int().min(1).max(5).default(1),
  openDrawer: z.boolean().default(false),
});

export const DatabaseConfigSchema = z.object({
  busyTimeoutMs: z.number().int().min(1000).max(60_000).default(5000),
  cacheSizeMb: z.number().int().min(8).max(512).default(64),
});

export const LoggingConfigSchema = z.object({
  level: LogLevelSchema.default('info'),
  maxFileSizeMb: z.number().int().min(1).max(200).default(20),
  retentionDays: z.number().int().min(1).max(365).default(30),
  console: z.boolean().default(false),
});

export const BackupConfigSchema = z.object({
  autoOnCashClose: z.boolean().default(true),
  autoDaily: z.boolean().default(true),
  dailyAtHour: z.number().int().min(0).max(23).default(7),
  keepDaily: z.number().int().min(1).max(90).default(7),
  keepWeekly: z.number().int().min(0).max(52).default(4),
  keepMonthly: z.number().int().min(0).max(60).default(12),
  secondaryDir: z.string().default(''),
});

export const LanRoleSchema = z.enum(['STANDALONE', 'SERVER', 'CLIENT']);

/**
 * Multipuesto en LAN (docs/01-arquitectura, seccion 7).
 *
 * `STANDALONE` es el modo de siempre: base propia, nadie mas la toca.
 * `SERVER` ademas escucha en `lanPort` y atiende a las `CLIENT` de la LAN.
 * `CLIENT` no tiene base local: todo lo que no sea leer/escribir esta misma
 * configuracion viaja por HTTP a `serverHost:serverPort`.
 *
 * Cambiar de rol se guarda como cualquier otro ajuste, pero solo se aplica
 * en el proximo arranque (que base usa el proceso se decide una vez, al
 * bootear) — la UI de Ajustes lo deja explicito y pide reiniciar.
 */
export const NetworkConfigSchema = z.object({
  role: LanRoleSchema.default('STANDALONE'),
  /** Puerto donde el SERVER escucha. Solo importa en ese rol. */
  lanPort: z.number().int().min(1).max(65_535).default(4780),
  /** Direccion del SERVER. Solo importa en rol CLIENT. */
  serverHost: z.string().default(''),
  serverPort: z.number().int().min(1).max(65_535).default(4780),
});

export const UiConfigSchema = z.object({
  reducedMotion: z.boolean().default(false),
  performanceMode: z.boolean().default(false),
});

export const AppConfigSchema = z.object({
  version: z.literal(1).default(1),
  device: DeviceConfigSchema.prefault({}),
  locale: LocaleConfigSchema.prefault({}),
  operations: OperationsConfigSchema.prefault({}),
  printing: PrintingConfigSchema.prefault({}),
  database: DatabaseConfigSchema.prefault({}),
  logging: LoggingConfigSchema.prefault({}),
  backup: BackupConfigSchema.prefault({}),
  ui: UiConfigSchema.prefault({}),
  network: NetworkConfigSchema.prefault({}),
});

/**
 * Parche parcial y profundo. Zod 4 quito `deepPartial()`, y escribirlo explicito
 * es mejor de todos modos: deja a la vista que se puede tocar desde la UI.
 */
export const AppConfigPatchSchema = z.object({
  device: DeviceConfigSchema.partial().optional(),
  locale: LocaleConfigSchema.partial().optional(),
  operations: OperationsConfigSchema.partial().optional(),
  printing: PrintingConfigSchema.partial().optional(),
  database: DatabaseConfigSchema.partial().optional(),
  logging: LoggingConfigSchema.partial().optional(),
  backup: BackupConfigSchema.partial().optional(),
  ui: UiConfigSchema.partial().optional(),
  network: NetworkConfigSchema.partial().optional(),
});

export type LanRole = z.infer<typeof LanRoleSchema>;
export type PrintingConfig = z.infer<typeof PrintingConfigSchema>;
export type PrinterTransport = z.infer<typeof PrinterTransportSchema>;
export type AppConfig = z.infer<typeof AppConfigSchema>;
export type AppConfigPatch = z.infer<typeof AppConfigPatchSchema>;

export const defaultAppConfig = (): AppConfig => AppConfigSchema.parse({});
