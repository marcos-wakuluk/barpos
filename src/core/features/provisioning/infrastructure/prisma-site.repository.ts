import type { PrismaContext } from '../../../shared/infrastructure/prisma/prisma-context.js';
import type { SiteId } from '../../../shared/kernel/branded-id.js';
import type { SiteRepository } from '../application/ports/site.repository.js';

export class PrismaSiteRepository implements SiteRepository {
  constructor(private readonly context: PrismaContext) {}

  async getName(siteId: SiteId): Promise<string | null> {
    const site = await this.context.client.site.findUnique({ where: { id: siteId } });
    return site?.name ?? null;
  }

  async rename(siteId: SiteId, name: string): Promise<void> {
    await this.context.client.site.update({ where: { id: siteId }, data: { name } });
  }
}
