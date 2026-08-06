import type { SiteId } from '../../../../shared/kernel/branded-id.js';

export interface SiteRepository {
  getName(siteId: SiteId): Promise<string | null>;
  rename(siteId: SiteId, name: string): Promise<void>;
}
