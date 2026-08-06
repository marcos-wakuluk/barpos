import { z } from 'zod';
import { AppConfigSchema } from './app-config.dto.js';
import { AuthSessionSchema } from './auth.dto.js';

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  electron: z.string(),
  node: z.string(),
  chrome: z.string(),
  platform: z.string(),
  arch: z.string(),
  isPackaged: z.boolean(),
  environment: z.enum(['development', 'production', 'test']),
});

export const DatabaseInfoSchema = z.object({
  file: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  integrityOk: z.boolean(),
  journalMode: z.string(),
  foreignKeys: z.boolean(),
  tableCount: z.number().int().nonnegative(),
  migrationsApplied: z.array(z.string()),
  migrationsTotal: z.number().int().nonnegative(),
  bootMs: z.number().int().nonnegative(),
});

export const PathsInfoSchema = z.object({
  dataDir: z.string(),
  databaseFile: z.string(),
  logsDir: z.string(),
  backupsDir: z.string(),
});

export const SystemDiagnosticsSchema = z.object({
  app: AppInfoSchema,
  paths: PathsInfoSchema,
  database: DatabaseInfoSchema,
  config: AppConfigSchema,
  uptimeMs: z.number().int().nonnegative(),
  startedAt: z.string(),
});

export const SelfTestStepSchema = z.object({
  name: z.string(),
  ok: z.boolean(),
  durationMs: z.number().nonnegative(),
  detail: z.string(),
});

export const SelfTestReportSchema = z.object({
  ok: z.boolean(),
  totalMs: z.number().nonnegative(),
  steps: z.array(SelfTestStepSchema),
});

/**
 * La sesion cambio en el proceso principal. `reason` deja que la UI distinga un
 * cierre voluntario de un bloqueo por inactividad, que se explican distinto.
 */
export const SessionChangedSchema = z.object({
  session: AuthSessionSchema.nullable(),
  reason: z.enum(['login', 'logout', 'inactivity', 'pin-changed']),
});

export const UpdaterStateSchema = z.enum([
  'unsupported',
  'idle',
  'checking',
  'available',
  'not-available',
  'downloading',
  'downloaded',
  'error',
]);

export const UpdaterStatusSchema = z.object({
  state: UpdaterStateSchema,
  currentVersion: z.string(),
  availableVersion: z.string().nullable(),
  progressPercent: z.number().nullable(),
  error: z.string().nullable(),
});

export const HeartbeatSchema = z.object({
  at: z.string(),
  uptimeMs: z.number().int().nonnegative(),
  rssBytes: z.number().int().nonnegative(),
});

export type UpdaterStatusDto = z.infer<typeof UpdaterStatusSchema>;
export type AppInfo = z.infer<typeof AppInfoSchema>;
export type DatabaseInfo = z.infer<typeof DatabaseInfoSchema>;
export type SystemDiagnostics = z.infer<typeof SystemDiagnosticsSchema>;
export type SelfTestReport = z.infer<typeof SelfTestReportSchema>;
export type SelfTestStep = z.infer<typeof SelfTestStepSchema>;
export type Heartbeat = z.infer<typeof HeartbeatSchema>;
export type SessionChanged = z.infer<typeof SessionChangedSchema>;
