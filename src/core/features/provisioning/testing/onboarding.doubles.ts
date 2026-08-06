import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { SettingsRepository } from '../../auth/application/ports/settings.repository.js';
import type { SiteRepository } from '../application/ports/site.repository.js';

export class InMemorySettingsRepository implements SettingsRepository {
  readonly values = new Map<string, string>();

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.values.get(key) ?? null);
  }

  set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
    return Promise.resolve();
  }
}

export class InMemorySiteRepository implements SiteRepository {
  readonly names = new Map<string, string>();

  seed(siteId: SiteId, name: string): this {
    this.names.set(siteId, name);
    return this;
  }

  getName(siteId: SiteId): Promise<string | null> {
    return Promise.resolve(this.names.get(siteId) ?? null);
  }

  rename(siteId: SiteId, name: string): Promise<void> {
    this.names.set(siteId, name);
    return Promise.resolve();
  }
}
