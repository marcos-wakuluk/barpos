import type { SettingsRepository } from '../../../features/auth/application/ports/settings.repository.js';
import type { PrismaContext } from './prisma-context.js';

export class PrismaSettingsRepository implements SettingsRepository {
  constructor(private readonly context: PrismaContext) {}

  async get(key: string): Promise<string | null> {
    const row = await this.context.client.setting.findUnique({ where: { key } });
    return row?.value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.context.client.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  }
}
