import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type CategoryId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import { Category } from '../../domain/category.entity.js';
import type { CategoryAdminDependencies } from './category-admin.deps.js';
import { toCategorySummary, type CategorySummary } from './category-summary.js';

export interface CreateCategoryInput {
  readonly actor: AuthSession;
  readonly name: string;
  readonly color: string;
  readonly icon?: string | null;
}

export class CreateCategoryUseCase implements UseCase<CreateCategoryInput, CategorySummary> {
  constructor(private readonly deps: CategoryAdminDependencies) {}

  async execute(input: CreateCategoryInput): Promise<Result<CategorySummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const name = input.name.trim();
      const existing = await this.deps.categories.findByName(this.deps.siteId, name);
      if (existing !== null) {
        return err(CatalogErrors.categoryNameTaken(name));
      }

      const sortOrder = await this.deps.categories.nextSortOrder(this.deps.siteId);
      const category = Category.create({
        id: asId<CategoryId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        name,
        color: input.color,
        icon: input.icon ?? null,
        sortOrder,
      });

      await this.deps.categories.save(category);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CATEGORY_CREATED,
        entityType: 'Category',
        entityId: category.id,
        metadata: { name: category.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: this.deps.clock.now(),
      });

      return ok(toCategorySummary(category));
    });
  }
}
