import type { AuditRepository } from '../../../audit/domain/ports/audit.repository.js';
import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import type { Clock } from '../../../../shared/kernel/clock.js';
import type { IdGenerator } from '../../../../shared/kernel/id.js';
import { asId, type AuditLogId, type SiteId } from '../../../../shared/kernel/branded-id.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import { AuthErrors } from '../../domain/auth.errors.js';
import { Pin } from '../../domain/pin.vo.js';
import type { PinHasher } from '../../domain/ports/pin-hasher.js';
import type { RoleRepository } from '../../domain/ports/role.repository.js';
import type { UserRepository } from '../../domain/ports/user.repository.js';
import type { Role } from '../../domain/role.entity.js';
import type { User } from '../../domain/user.entity.js';
import type { AuthSession } from '../auth-session.js';
import type { Authenticator, Credentials } from '../ports/authenticator.js';

export interface AuthenticateDependencies {
  readonly users: UserRepository;
  readonly roles: RoleRepository;
  readonly hasher: PinHasher;
  readonly audit: AuditRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly siteId: SiteId;
  readonly deviceName: string;
}

/**
 * Verificacion de credenciales con bloqueo progresivo y auditoria.
 *
 * Todos los caminos de fallo devuelven el MISMO error salvo cuenta bloqueada o
 * inactiva: distinguir "usuario inexistente" de "PIN incorrecto" confirmaria
 * que ese usuario existe.
 */
export class AuthenticateService implements Authenticator {
  constructor(private readonly deps: AuthenticateDependencies) {}

  async verify(credentials: Credentials): Promise<Result<AuthSession, AppError>> {
    const now = this.deps.clock.now();
    const username = credentials.username.trim().toLowerCase();
    const user = await this.deps.users.findByUsername(this.deps.siteId, username);

    if (user === null) {
      await this.recordFailure(username, 'usuario inexistente');
      return err(AuthErrors.invalidCredentials());
    }
    if (!user.isActive) {
      return err(AuthErrors.accountInactive());
    }
    if (user.isLockedAt(now)) {
      return err(AuthErrors.accountLocked(user.lockedUntil ?? now));
    }

    const pin = Pin.parseForVerification(credentials.pin);
    if (pin === null || !(await this.deps.hasher.verify(pin, user.pinHash))) {
      return err(await this.onWrongPin(user, now));
    }

    return ok(await this.onSuccess(user, pin, now));
  }

  private async onWrongPin(user: User, now: Date): Promise<AppError> {
    const lockedUntil = user.registerFailedLogin(now);
    await this.deps.users.save(user);
    await this.recordFailure(user.username, 'PIN incorrecto');

    if (lockedUntil !== null) {
      await this.record(AuditAction.USER_LOCKED, {
        username: user.username,
        until: lockedUntil.toISOString(),
      });
      return AuthErrors.accountLocked(lockedUntil);
    }
    return AuthErrors.invalidCredentials();
  }

  private async onSuccess(user: User, pin: Pin, now: Date): Promise<AuthSession> {
    // Rehash oportunista: si el algoritmo o sus parametros cambiaron, el hash se
    // renueva en el proximo login del usuario, sin pedirle nada (ADR-007).
    if (this.deps.hasher.needsRehash(user.pinHash)) {
      user.changePin(await this.deps.hasher.hash(pin), now);
    }

    user.registerSuccessfulLogin(now);
    await this.deps.users.save(user);
    await this.record(AuditAction.USER_LOGIN, { username: user.username });

    const role = await this.deps.roles.findById(user.roleId);
    if (role === null) {
      throw AuthErrors.roleNotFound(user.roleId);
    }

    return toSession(user, role, now);
  }

  private async recordFailure(username: string, reason: string): Promise<void> {
    await this.record(AuditAction.USER_LOGIN_FAILED, { username, reason });
  }

  private async record(
    action: (typeof AuditAction)[keyof typeof AuditAction],
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await this.deps.audit.append({
      id: asId<AuditLogId>(this.deps.ids.next()),
      siteId: this.deps.siteId,
      userId: null,
      action,
      entityType: 'User',
      entityId: null,
      metadata,
      deviceName: this.deps.deviceName,
      createdAt: this.deps.clock.now(),
    });
  }
}

export const toSession = (user: User, role: Role, now: Date): AuthSession => ({
  userId: user.id,
  siteId: user.siteId,
  username: user.username,
  fullName: user.fullName,
  roleId: role.id,
  roleName: role.name,
  permissions: role.toSnapshot().permissions,
  isAdmin: role.isAdmin,
  loginAt: now,
  mustChangePin: false,
});
