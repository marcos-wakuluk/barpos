import type { SiteId, UserId } from '../../../../shared/kernel/branded-id.js';
import type { User } from '../user.entity.js';

/**
 * Puerto del agregado User. Expone lo que los casos de uso necesitan y nada mas:
 * no hay `delete` porque los usuarios se desactivan, nunca se borran (la auditoria
 * de ventas los referencia para siempre).
 */
export interface UserRepository {
  findById(id: UserId): Promise<User | null>;
  findByUsername(siteId: SiteId, username: string): Promise<User | null>;
  listActive(siteId: SiteId): Promise<readonly User[]>;
  listAll(siteId: SiteId): Promise<readonly User[]>;
  countActiveAdmins(siteId: SiteId): Promise<number>;
  existsUsername(siteId: SiteId, username: string): Promise<boolean>;
  save(user: User): Promise<void>;
}
