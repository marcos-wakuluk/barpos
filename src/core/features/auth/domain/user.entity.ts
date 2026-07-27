import { AggregateRoot } from '../../../shared/domain/domain-event.js';
import type { RoleId, SiteId, UserId } from '../../../shared/kernel/branded-id.js';
import { AuthErrors } from './auth.errors.js';

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
const FAILURES_PER_LOCK = 5;

/**
 * Bloqueo progresivo (ADR-007). Con un PIN de 4 digitos, esto —y no el KDF— es
 * la defensa real: probar 10.000 combinaciones a 5 minutos por tanda es inviable
 * en el turno de una noche.
 */
const LOCK_DURATIONS_MS = [5_000, 30_000, 300_000, 900_000] as const;
const MAX_LOCK_MS = LOCK_DURATIONS_MS[LOCK_DURATIONS_MS.length - 1] ?? 900_000;

export interface UserSnapshot {
  readonly id: UserId;
  readonly siteId: SiteId;
  readonly fullName: string;
  readonly username: string;
  readonly pinHash: string;
  readonly roleId: RoleId;
  readonly isActive: boolean;
  readonly failedLogins: number;
  readonly lockedUntil: Date | null;
  readonly lastLoginAt: Date | null;
}

type UserState = { -readonly [K in keyof UserSnapshot]: UserSnapshot[K] };

export class User extends AggregateRoot<UserId> {
  private constructor(private readonly state: UserState) {
    super(state.id);
  }

  static create(input: {
    id: UserId;
    siteId: SiteId;
    fullName: string;
    username: string;
    pinHash: string;
    roleId: RoleId;
  }): User {
    const username = input.username.trim().toLowerCase();
    const fullName = input.fullName.trim();

    if (!USERNAME_PATTERN.test(username)) {
      throw AuthErrors.invalidUsername(
        'El usuario debe tener entre 3 y 32 caracteres: letras, numeros, punto, guion o guion bajo',
      );
    }
    if (fullName.length === 0) {
      throw AuthErrors.invalidUsername('El nombre completo no puede estar vacio');
    }

    return new User({
      id: input.id,
      siteId: input.siteId,
      fullName,
      username,
      pinHash: input.pinHash,
      roleId: input.roleId,
      isActive: true,
      failedLogins: 0,
      lockedUntil: null,
      lastLoginAt: null,
    });
  }

  static fromSnapshot(snapshot: UserSnapshot): User {
    return new User({ ...snapshot });
  }

  get siteId(): SiteId {
    return this.state.siteId;
  }
  get username(): string {
    return this.state.username;
  }
  get fullName(): string {
    return this.state.fullName;
  }
  get pinHash(): string {
    return this.state.pinHash;
  }
  get roleId(): RoleId {
    return this.state.roleId;
  }
  get isActive(): boolean {
    return this.state.isActive;
  }
  get failedLogins(): number {
    return this.state.failedLogins;
  }
  get lockedUntil(): Date | null {
    return this.state.lockedUntil;
  }
  get lastLoginAt(): Date | null {
    return this.state.lastLoginAt;
  }

  isLockedAt(now: Date): boolean {
    const until = this.state.lockedUntil;
    return until !== null && until.getTime() > now.getTime();
  }

  /** Devuelve el momento hasta el que queda bloqueado, o null si todavia no lo esta. */
  registerFailedLogin(now: Date): Date | null {
    this.state.failedLogins += 1;

    if (this.state.failedLogins % FAILURES_PER_LOCK !== 0) {
      return null;
    }

    const round = Math.min(
      Math.floor(this.state.failedLogins / FAILURES_PER_LOCK) - 1,
      LOCK_DURATIONS_MS.length - 1,
    );
    const until = new Date(now.getTime() + (LOCK_DURATIONS_MS[round] ?? MAX_LOCK_MS));
    this.state.lockedUntil = until;

    this.record({
      eventType: 'UserLocked',
      aggregateType: 'User',
      aggregateId: this.id,
      occurredAt: now,
      payload: { username: this.state.username, until: until.toISOString() },
    });

    return until;
  }

  registerSuccessfulLogin(now: Date): void {
    this.unlock();
    this.state.lastLoginAt = now;

    this.record({
      eventType: 'UserLoggedIn',
      aggregateType: 'User',
      aggregateId: this.id,
      occurredAt: now,
      payload: { username: this.state.username },
    });
  }

  changePin(pinHash: string, now: Date): void {
    this.state.pinHash = pinHash;
    this.unlock();

    this.record({
      eventType: 'UserPinChanged',
      aggregateType: 'User',
      aggregateId: this.id,
      occurredAt: now,
      payload: { username: this.state.username },
    });
  }

  rename(fullName: string): void {
    const trimmed = fullName.trim();
    if (trimmed.length === 0) {
      throw AuthErrors.invalidUsername('El nombre completo no puede estar vacio');
    }
    this.state.fullName = trimmed;
  }

  assignRole(roleId: RoleId): void {
    this.state.roleId = roleId;
  }

  activate(): void {
    this.state.isActive = true;
  }

  deactivate(): void {
    this.state.isActive = false;
    this.unlock();
  }

  /** Desbloqueo manual por un administrador, sin tocar el PIN. */
  unlock(): void {
    this.state.failedLogins = 0;
    this.state.lockedUntil = null;
  }

  toSnapshot(): UserSnapshot {
    return { ...this.state };
  }
}
