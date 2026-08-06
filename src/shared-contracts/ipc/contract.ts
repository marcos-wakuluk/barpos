import { z } from 'zod';
import { AppConfigPatchSchema, AppConfigSchema } from '../dto/app-config.dto.js';
import {
  AuthorizationGrantSchema,
  AuthorizeInputSchema,
  AuthSessionSchema,
  ChangePinInputSchema,
  CreateUserInputSchema,
  LoginCandidateSchema,
  LoginInputSchema,
  ResetPinInputSchema,
  RoleSummarySchema,
  UpdateUserInputSchema,
  UserSummarySchema,
} from '../dto/auth.dto.js';
import {
  HeartbeatSchema,
  SelfTestReportSchema,
  SessionChangedSchema,
  SystemDiagnosticsSchema,
  UpdaterStatusSchema,
} from '../dto/system.dto.js';
import { AUTHENTICATED, PUBLIC, requires, type IpcAccess } from './access.js';
import { opsContract } from './ops-contract.js';
import { posContract } from './pos-contract.js';

interface IpcProcedure {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly access: IpcAccess;
}

/**
 * Registro central de procedimientos IPC.
 *
 * Unica fuente de verdad del contrato entre main y renderer: agregar un canal
 * aca da tipado, validacion, autocompletado y control de acceso en las dos
 * puntas. Un canal que no este en este objeto no existe.
 *
 * `access` es obligatorio a proposito. La verificacion corre en el main, del
 * lado que el renderer no puede tocar. Los canales de catalogo, caja y ventas
 * viven en `pos-contract.ts` y se fusionan aca: es el mismo contrato, separado
 * solo para no exceder el limite de lineas por archivo.
 */
export const ipcContract = {
  // ── Sistema ────────────────────────────────────────────────────────────
  'system.diagnostics': {
    input: z.void(),
    output: SystemDiagnosticsSchema,
    access: AUTHENTICATED,
  },
  'system.selfTest': {
    input: z.void(),
    output: SelfTestReportSchema,
    access: requires('settings.manage'),
  },
  'system.config.get': {
    // Publico: el renderer necesita la configuracion para pintar el login.
    input: z.void(),
    output: AppConfigSchema,
    access: PUBLIC,
  },
  'system.config.update': {
    input: AppConfigPatchSchema,
    output: AppConfigSchema,
    access: requires('settings.manage'),
  },
  'system.updater.status': {
    input: z.void(),
    output: UpdaterStatusSchema,
    access: requires('settings.manage'),
  },
  'system.updater.check': {
    input: z.void(),
    output: UpdaterStatusSchema,
    access: requires('settings.manage'),
  },
  'system.updater.install': {
    input: z.void(),
    output: z.void(),
    access: requires('settings.manage'),
  },
  'system.openLogsFolder': {
    input: z.void(),
    output: z.object({ opened: z.boolean() }),
    access: requires('settings.manage'),
  },

  // ── Autenticacion ──────────────────────────────────────────────────────
  'auth.loginCandidates': {
    input: z.void(),
    output: z.array(LoginCandidateSchema),
    access: PUBLIC,
  },
  'auth.login': {
    input: LoginInputSchema,
    output: AuthSessionSchema,
    access: PUBLIC,
  },
  'auth.session': {
    input: z.void(),
    output: AuthSessionSchema.nullable(),
    access: PUBLIC,
  },
  'auth.logout': {
    input: z.void(),
    output: z.void(),
    access: AUTHENTICATED,
  },
  'auth.changePin': {
    input: ChangePinInputSchema,
    output: z.void(),
    access: AUTHENTICATED,
  },
  'auth.authorize': {
    input: AuthorizeInputSchema,
    output: AuthorizationGrantSchema,
    access: AUTHENTICATED,
  },

  // ── Usuarios ───────────────────────────────────────────────────────────
  'users.list': {
    input: z.void(),
    output: z.array(UserSummarySchema),
    access: requires('user.manage'),
  },
  'users.create': {
    input: CreateUserInputSchema,
    output: UserSummarySchema,
    access: requires('user.manage'),
  },
  'users.update': {
    input: UpdateUserInputSchema,
    output: UserSummarySchema,
    access: requires('user.manage'),
  },
  'users.resetPin': {
    input: ResetPinInputSchema,
    output: z.void(),
    access: requires('user.manage'),
  },
  'roles.list': {
    input: z.void(),
    output: z.array(RoleSummarySchema),
    access: requires('user.manage'),
  },

  ...posContract,
  ...opsContract,
} as const satisfies Record<string, IpcProcedure>;

export type IpcContract = typeof ipcContract;
export type IpcChannel = keyof IpcContract;

export type IpcInput<C extends IpcChannel> = z.input<IpcContract[C]['input']>;
export type IpcOutput<C extends IpcChannel> = z.output<IpcContract[C]['output']>;

export const IPC_CHANNELS = Object.keys(ipcContract) as readonly IpcChannel[];

/**
 * Eventos push del main hacia el renderer. Sin esto, la UI tendria que hacer
 * polling, que es exactamente lo que no queremos en el camino critico.
 */
export const ipcEvents = {
  'system.heartbeat': HeartbeatSchema,
  'auth.sessionChanged': SessionChangedSchema,
} as const;

export type IpcEvents = typeof ipcEvents;
export type IpcEventName = keyof IpcEvents;
export type IpcEventPayload<E extends IpcEventName> = z.output<IpcEvents[E]>;

export const IPC_EVENT_NAMES = Object.keys(ipcEvents) as readonly IpcEventName[];
