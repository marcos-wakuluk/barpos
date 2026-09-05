import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import {
  asId,
  type AuditLogId,
  type CategoryId,
  type ProductId,
} from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import { Product } from '../../domain/product.entity.js';
import type { ProductAdminDependencies } from './product-admin.deps.js';
import { toProductSummary, type ProductSummary } from './product-summary.js';

export interface CreateProductInput {
  readonly actor: AuthSession;
  readonly categoryId: CategoryId;
  readonly name: string;
  readonly priceCents: number;
  readonly shortName?: string | null;
  readonly sku?: string | null;
  readonly color?: string | null;
  readonly icon?: string | null;
  readonly isFavorite?: boolean;
  readonly trackStock?: boolean;
  readonly stockQty?: number | null;
}

export class CreateProductUseCase implements UseCase<CreateProductInput, ProductSummary> {
  constructor(private readonly deps: ProductAdminDependencies) {}

  async execute(input: CreateProductInput): Promise<Result<ProductSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const category = await this.deps.categories.findById(input.categoryId);
      if (category === null) {
        return err(CatalogErrors.categoryNotFound(input.categoryId));
      }

      if (input.sku != null && input.sku.trim() !== '') {
        const existing = await this.deps.products.findBySku(this.deps.siteId, input.sku);
        if (existing !== null) {
          return err(CatalogErrors.skuTaken(input.sku));
        }
      }

      const sortOrder = await this.deps.products.nextSortOrder(input.categoryId);
      const product = Product.create({
        id: asId<ProductId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        categoryId: input.categoryId,
        name: input.name,
        price: Money.fromCents(input.priceCents),
        shortName: input.shortName ?? null,
        sku: input.sku ?? null,
        color: input.color ?? null,
        icon: input.icon ?? null,
        sortOrder,
        isFavorite: input.isFavorite ?? false,
        trackStock: input.trackStock ?? false,
        stockQty: input.stockQty ?? null,
      });

      await this.deps.products.save(product);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.PRODUCT_CREATED,
        entityType: 'Product',
        entityId: product.id,
        metadata: { name: product.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: this.deps.clock.now(),
      });

      return ok(toProductSummary(product));
    });
  }
}
