import type { CategoryId } from '../../../../shared/kernel/branded-id.js';
import type { Category } from '../../domain/category.entity.js';

export interface CategorySummary {
  readonly id: CategoryId;
  readonly name: string;
  readonly color: string;
  readonly icon: string | null;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly isSellable: boolean;
}

export const toCategorySummary = (category: Category): CategorySummary => ({
  id: category.id,
  name: category.name,
  color: category.color.value,
  icon: category.icon,
  sortOrder: category.sortOrder,
  isActive: category.isActive,
  isSellable: category.isSellable,
});
