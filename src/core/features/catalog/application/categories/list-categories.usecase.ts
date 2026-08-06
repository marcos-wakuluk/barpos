import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { CategoryRepository } from '../../domain/ports/category.repository.js';
import { toCategorySummary, type CategorySummary } from './category-summary.js';

export class ListCategoriesUseCase implements UseCase<void, readonly CategorySummary[]> {
  constructor(
    private readonly categories: CategoryRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(): Promise<Result<readonly CategorySummary[], AppError>> {
    const categories = await this.categories.listAll(this.siteId);
    return ok(categories.map(toCategorySummary));
  }
}
