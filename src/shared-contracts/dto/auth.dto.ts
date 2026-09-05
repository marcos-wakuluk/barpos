import { z } from 'zod';

/** Espejo de `Permission` del dominio. Se valida la coincidencia con un test. */
export const PermissionSchema = z.enum([
  'sale.register',
  'sale.void.own',
  'sale.void.any',
  'sale.discount',
  'sale.reprint',
  'cash.open',
  'cash.close',
  'cash.movement',
  'cash.forceClose',
  'catalog.read',
  'catalog.write',
  'catalog.price',
  'catalog.stock',
  'report.read',
  'report.export',
  'user.manage',
  'settings.manage',
  'backup.manage',
  'audit.read',
]);

export type PermissionName = z.infer<typeof PermissionSchema>;

export const AuthSessionSchema = z.object({
  userId: z.string(),
  siteId: z.string(),
  username: z.string(),
  fullName: z.string(),
  roleId: z.string(),
  roleName: z.string(),
  permissions: z.array(z.string()),
  isAdmin: z.boolean(),
  loginAt: z.string(),
  mustChangePin: z.boolean(),
});

export const LoginInputSchema = z.object({
  username: z.string().min(1, 'Elegi un usuario'),
  pin: z.string().min(1, 'Ingresa el PIN'),
});

export const ChangePinInputSchema = z.object({
  currentPin: z.string().min(1),
  newPin: z.string().min(4).max(6),
});

export const AuthorizeInputSchema = z.object({
  username: z.string().min(1),
  pin: z.string().min(1),
  permission: PermissionSchema,
  action: z.string().min(1).max(120),
});

export const AuthorizationGrantSchema = z.object({
  authorizedById: z.string(),
  authorizedByName: z.string(),
});

export const UserSummarySchema = z.object({
  id: z.string(),
  fullName: z.string(),
  username: z.string(),
  roleId: z.string(),
  roleName: z.string(),
  isActive: z.boolean(),
  isLocked: z.boolean(),
  lastLoginAt: z.string().nullable(),
});

export const RoleSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  isSystem: z.boolean(),
  permissionCount: z.number().int().nonnegative(),
  isAdmin: z.boolean(),
});

export const CreateUserInputSchema = z.object({
  fullName: z.string().min(2).max(80),
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, numeros, punto, guion o guion bajo'),
  pin: z.string().min(4).max(6),
  roleId: z.string().min(1),
});

export const UpdateUserInputSchema = z.object({
  userId: z.string().min(1),
  fullName: z.string().min(2).max(80).optional(),
  roleId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  unlock: z.boolean().optional(),
});

export const ResetPinInputSchema = z.object({
  userId: z.string().min(1),
  newPin: z.string().min(4).max(6),
});

/** Lista para la pantalla de login: quien puede entrar en este puesto. */
export const LoginCandidateSchema = z.object({
  username: z.string(),
  fullName: z.string(),
  roleName: z.string(),
});

export type AuthSessionDto = z.infer<typeof AuthSessionSchema>;
export type UserSummaryDto = z.infer<typeof UserSummarySchema>;
export type RoleSummaryDto = z.infer<typeof RoleSummarySchema>;
export type LoginCandidateDto = z.infer<typeof LoginCandidateSchema>;
export type AuthorizationGrantDto = z.infer<typeof AuthorizationGrantSchema>;
