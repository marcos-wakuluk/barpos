import { Entity } from '../../../shared/domain/entity.js';
import type { RoleId } from '../../../shared/kernel/branded-id.js';
import { AuthErrors } from './auth.errors.js';
import { SYSTEM_ROLE_PERMISSIONS, WILDCARD_PERMISSION } from './permissions.js';
import type { SystemRole } from './permissions.js';

export interface RoleSnapshot {
  readonly id: RoleId;
  readonly name: string;
  readonly isSystem: boolean;
  readonly permissions: readonly string[];
}

export class Role extends Entity<RoleId> {
  private constructor(
    id: RoleId,
    readonly name: string,
    readonly isSystem: boolean,
    private readonly permissions: ReadonlySet<string>,
  ) {
    super(id);
  }

  static create(input: {
    id: RoleId;
    name: string;
    isSystem?: boolean;
    permissions: readonly string[];
  }): Role {
    const name = input.name.trim().toUpperCase();
    if (name.length === 0) {
      throw AuthErrors.invalidUsername('El rol necesita un nombre');
    }
    return new Role(input.id, name, input.isSystem ?? false, new Set(input.permissions));
  }

  static system(id: RoleId, name: SystemRole): Role {
    return new Role(id, name, true, new Set(SYSTEM_ROLE_PERMISSIONS[name]));
  }

  static fromSnapshot(snapshot: RoleSnapshot): Role {
    return new Role(snapshot.id, snapshot.name, snapshot.isSystem, new Set(snapshot.permissions));
  }

  can(permission: string): boolean {
    return this.permissions.has(WILDCARD_PERMISSION) || this.permissions.has(permission);
  }

  get isAdmin(): boolean {
    return this.permissions.has(WILDCARD_PERMISSION);
  }

  /** Los roles de sistema no se editan: el seed y el codigo asumen sus permisos. */
  withPermissions(permissions: readonly string[]): Role {
    if (this.isSystem) {
      throw AuthErrors.systemRoleImmutable(this.name);
    }
    return new Role(this.id, this.name, this.isSystem, new Set(permissions));
  }

  toSnapshot(): RoleSnapshot {
    return {
      id: this.id,
      name: this.name,
      isSystem: this.isSystem,
      permissions: [...this.permissions],
    };
  }
}
