import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type CategoryId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import type { CategoryAdminDependencies } from './category-admin.deps.js';
import { toCategorySummary, type CategorySummary } from './category-summary.js';

export interface UpdateCategoryInput {
  readonly actor: AuthSession;
  readonly categoryId: CategoryId;
  readonly name?: string;
  readonly color?: string;
  readonly icon?: string | null;
  readonly sortOrder?: number;
  readonly isActive?: boolean;
}

export class UpdateCategoryUseCase implements UseCase<UpdateCategoryInput, CategorySummary> {
  constructor(private readonly deps: CategoryAdminDependencies) {}

  async execute(input: UpdateCategoryInput): Promise<Result<CategorySummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const category = await this.deps.categories.findById(input.categoryId);
      if (category === null) {
        return err(CatalogErrors.categoryNotFound(input.categoryId));
      }

      if (input.name !== undefined && input.name.trim() !== category.name) {
        const existing = await this.deps.categories.findByName(this.deps.siteId, input.name.trim());
        if (existing !== null && existing.id !== category.id) {
          return err(CatalogErrors.categoryNameTaken(input.name.trim()));
        }
        category.rename(input.name);
      }
      if (input.color !== undefined) {
        category.recolor(input.color);
      }
      if (input.icon !== undefined) {
        category.changeIcon(input.icon);
      }
      if (input.sortOrder !== undefined) {
        category.moveTo(input.sortOrder);
      }
      if (input.isActive === true) {
        category.activate();
      } else if (input.isActive === false) {
        category.deactivate();
      }

      await this.deps.categories.save(category);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CATEGORY_UPDATED,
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
