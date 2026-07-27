import type { RoleId } from '../../../../shared/kernel/branded-id.js';
import type { Role } from '../role.entity.js';

export interface RoleRepository {
  findById(id: RoleId): Promise<Role | null>;
  findByName(name: string): Promise<Role | null>;
  listAll(): Promise<readonly Role[]>;
  save(role: Role): Promise<void>;
}
