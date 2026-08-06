import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type CategoryId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import type { CategoryAdminDependencies } from './category-admin.deps.js';
import { toCategorySummary, type CategorySummary } from './category-summary.js';

export interface ArchiveCategoryInput {
  readonly actor: AuthSession;
  readonly categoryId: CategoryId;
}

/** Archivar exige que la categoria no tenga productos vendibles: si no, hay que
 * moverlos o archivarlos primero (docs/07, EP-4). */
export class ArchiveCategoryUseCase implements UseCase<ArchiveCategoryInput, CategorySummary> {
  constructor(private readonly deps: CategoryAdminDependencies) {}

  async execute(input: ArchiveCategoryInput): Promise<Result<CategorySummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const category = await this.deps.categories.findById(input.categoryId);
      if (category === null) {
        return err(CatalogErrors.categoryNotFound(input.categoryId));
      }

      const activeProducts = await this.deps.categories.countSellableProducts(category.id);
      if (activeProducts > 0) {
        return err(CatalogErrors.categoryHasProducts(activeProducts));
      }

      const now = this.deps.clock.now();
      category.archive(now);
      await this.deps.categories.save(category);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.CATEGORY_ARCHIVED,
        entityType: 'Category',
        entityId: category.id,
        metadata: { name: category.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toCategorySummary(category));
    });
  }
}
