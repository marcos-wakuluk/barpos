import type { PrismaContext } from '../../shared/infrastructure/prisma/prisma-context.js';
import type { IdGenerator } from '../../shared/kernel/id.js';
import type { Logger } from '../../shared/kernel/logger.js';
import { SystemRole, SYSTEM_ROLE_PERMISSIONS } from '../auth/domain/permissions.js';
import type { PinHasher } from '../auth/domain/ports/pin-hasher.js';
import { generateAdminPin } from './admin-pin.js';
import { DEFAULT_CATEGORIES, DEFAULT_TICKET_TEMPLATE } from './default-catalog.js';

export interface SeedInput {
  readonly siteName: string;
  readonly deviceName: string;
  readonly machineId: string;
  readonly timezone: string;
  readonly currency: string;
  readonly now: Date;
  /** Solo para desarrollo: ver `admin-pin.ts`. `undefined` = PIN aleatorio de siempre. */
  readonly fixedAdminPin?: string;
}

export interface SeedReport {
  readonly siteId: string;
  readonly deviceId: string;
  readonly created: {
    readonly site: boolean;
    readonly device: boolean;
    readonly roles: number;
    readonly adminUser: boolean;
    readonly categories: number;
    readonly ticketTemplate: boolean;
  };
  /** Solo viene con valor la primera vez, cuando se crea el administrador. */
  readonly adminPin: string | null;
  readonly adminUsername: string;
}

const ROLE_IDS: Readonly<Record<SystemRole, string>> = {
  ADMIN: 'role-admin',
  MANAGER: 'role-manager',
  CASHIER: 'role-cashier',
  BARMAN: 'role-barman',
};

const ADMIN_USERNAME = 'admin';

/**
 * Provisiona una instalacion nueva. **Idempotente**: se ejecuta en cada arranque
 * y solo crea lo que falta, asi que agregar datos base en una version futura no
 * requiere ninguna migracion especial.
 *
 * Corre entero dentro de una transaccion: una instalacion a medias —con sitio
 * pero sin roles, por ejemplo— dejaria la app inutilizable y sin forma simple
 * de recuperarse.
 */
export class SeedRunner {
  constructor(
    private readonly context: PrismaContext,
    private readonly ids: IdGenerator,
    private readonly hasher: PinHasher,
    private readonly logger: Logger,
  ) {}

  async run(input: SeedInput): Promise<SeedReport> {
    const site = await this.ensureSite(input);
    const device = await this.ensureDevice(site.id, input);
    const roles = await this.ensureRoles();
    const admin = await this.ensureAdmin(site.id, input.now, input.fixedAdminPin);
    const categories = await this.ensureCategories(site.id);
    const template = await this.ensureTicketTemplate(site.id);

    const report: SeedReport = {
      siteId: site.id,
      deviceId: device.id,
      created: {
        site: site.created,
        device: device.created,
        roles,
        adminUser: admin.created,
        categories,
        ticketTemplate: template,
      },
      adminPin: admin.pin,
      adminUsername: ADMIN_USERNAME,
    };

    const somethingCreated = Object.values(report.created).some((value) =>
      typeof value === 'boolean' ? value : value > 0,
    );
    if (somethingCreated) {
      this.logger.info('Provisionamiento aplicado', { created: report.created });
    }
    return report;
  }

  private async ensureSite(input: SeedInput): Promise<{ id: string; created: boolean }> {
    const existing = await this.context.client.site.findFirst({ orderBy: { createdAt: 'asc' } });
    if (existing !== null) {
      return { id: existing.id, created: false };
    }

    const id = this.ids.next();
    await this.context.client.site.create({
      data: { id, name: input.siteName, timezone: input.timezone, currency: input.currency },
    });
    return { id, created: true };
  }

  private async ensureDevice(
    siteId: string,
    input: SeedInput,
  ): Promise<{ id: string; created: boolean }> {
    const existing = await this.context.client.device.findUnique({
      where: { machineId: input.machineId },
    });
    if (existing !== null) {
      await this.context.client.device.update({
        where: { id: existing.id },
        data: { lastSeenAt: input.now },
      });
      return { id: existing.id, created: false };
    }

    const id = this.ids.next();
    await this.context.client.device.create({
      data: {
        id,
        siteId,
        name: input.deviceName,
        kind: 'BAR',
        machineId: input.machineId,
        lastSeenAt: input.now,
      },
    });
    return { id, created: true };
  }

  private async ensureRoles(): Promise<number> {
    let created = 0;
    for (const name of Object.values(SystemRole)) {
      const id = ROLE_IDS[name];
      const existing = await this.context.client.role.findUnique({ where: { id } });
      const permissions = JSON.stringify(SYSTEM_ROLE_PERMISSIONS[name]);

      if (existing === null) {
        await this.context.client.role.create({
          data: { id, name, isSystem: true, permissions },
        });
        created += 1;
      } else if (existing.permissions !== permissions) {
        // Los permisos de los roles de sistema los define el codigo, no la base:
        // una version nueva que agrega un permiso lo propaga sola.
        await this.context.client.role.update({ where: { id }, data: { permissions } });
      }
    }
    return created;
  }

  private async ensureAdmin(
    siteId: string,
    now: Date,
    fixedAdminPin?: string,
  ): Promise<{ created: boolean; pin: string | null }> {
    const existing = await this.context.client.user.findUnique({
      where: { siteId_username: { siteId, username: ADMIN_USERNAME } },
    });
    if (existing !== null) {
      return { created: false, pin: null };
    }

    const pin = generateAdminPin(fixedAdminPin);
    await this.context.client.user.create({
      data: {
        id: this.ids.next(),
        siteId,
        fullName: 'Administrador',
        username: ADMIN_USERNAME,
        pinHash: await this.hasher.hash(pin),
        roleId: ROLE_IDS.ADMIN,
        isActive: true,
      },
    });

    await this.context.client.setting.upsert({
      where: { key: 'security.adminPinRotated' },
      create: { key: 'security.adminPinRotated', value: 'false' },
      update: {},
    });

    this.logger.warn('Administrador inicial creado: el PIN debe cambiarse en el primer acceso', {
      username: ADMIN_USERNAME,
      createdAt: now.toISOString(),
    });

    return { created: true, pin: pin.reveal() };
  }

  private async ensureCategories(siteId: string): Promise<number> {
    let created = 0;
    for (const category of DEFAULT_CATEGORIES) {
      const existing = await this.context.client.category.findUnique({
        where: { siteId_name: { siteId, name: category.name } },
      });
      if (existing !== null) {
        continue;
      }

      await this.context.client.category.create({
        data: {
          id: this.ids.next(),
          siteId,
          name: category.name,
          color: category.color,
          icon: category.icon,
          sortOrder: category.sortOrder,
          isActive: true,
        },
      });
      created += 1;
    }
    return created;
  }

  private async ensureTicketTemplate(siteId: string): Promise<boolean> {
    const existing = await this.context.client.ticketTemplate.findFirst({ where: { siteId } });
    if (existing !== null) {
      return false;
    }

    await this.context.client.ticketTemplate.create({
      data: {
        id: this.ids.next(),
        siteId,
        name: DEFAULT_TICKET_TEMPLATE.name,
        paperWidth: 'MM_58',
        header: DEFAULT_TICKET_TEMPLATE.header,
        footer: DEFAULT_TICKET_TEMPLATE.footer,
        isDefault: true,
      },
    });
    return true;
  }
}
