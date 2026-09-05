import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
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
import type { Product } from '../../domain/product.entity.js';
import type { ProductAdminDependencies } from './product-admin.deps.js';
import { toProductSummary, type ProductSummary } from './product-summary.js';

export interface UpdateProductInput {
  readonly actor: AuthSession;
  readonly productId: ProductId;
  readonly categoryId?: CategoryId;
  readonly name?: string;
  readonly shortName?: string | null;
  readonly sku?: string | null;
  readonly color?: string | null;
  readonly icon?: string | null;
  readonly sortOrder?: number;
  readonly isFavorite?: boolean;
  readonly isActive?: boolean;
  readonly trackStock?: boolean;
  readonly stockQty?: number | null;
}

export class UpdateProductUseCase implements UseCase<UpdateProductInput, ProductSummary> {
  constructor(private readonly deps: ProductAdminDependencies) {}

  async execute(input: UpdateProductInput): Promise<Result<ProductSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const product = await this.deps.products.findById(input.productId);
      if (product === null) {
        return err(CatalogErrors.productNotFound(input.productId));
      }

      const relocationError = await this.applyCategory(product, input);
      if (relocationError !== null) {
        return err(relocationError);
      }

      const skuError = await this.applySku(product, input);
      if (skuError !== null) {
        return err(skuError);
      }

      this.applyFields(product, input);

      await this.deps.products.save(product);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.PRODUCT_UPDATED,
        entityType: 'Product',
        entityId: product.id,
        metadata: { name: product.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: this.deps.clock.now(),
      });

      return ok(toProductSummary(product));
    });
  }

  private async applyCategory(
    product: Product,
    input: UpdateProductInput,
  ): Promise<AppError | null> {
    if (input.categoryId === undefined) {
      return null;
    }
    const category = await this.deps.categories.findById(input.categoryId);
    if (category === null) {
      return CatalogErrors.categoryNotFound(input.categoryId);
    }
    product.moveToCategory(input.categoryId);
    return null;
  }

  private async applySku(product: Product, input: UpdateProductInput): Promise<AppError | null> {
    if (input.sku === undefined || input.sku === product.sku) {
      return null;
    }
    if (input.sku != null && input.sku.trim() !== '') {
      const existing = await this.deps.products.findBySku(this.deps.siteId, input.sku);
      if (existing !== null && existing.id !== product.id) {
        return CatalogErrors.skuTaken(input.sku);
      }
    }
    product.changeSku(input.sku);
    return null;
  }

  private applyFields(product: Product, input: UpdateProductInput): void {
    if (input.name !== undefined || input.shortName !== undefined) {
      product.rename(input.name ?? product.name, input.shortName);
    }
    if (input.color !== undefined || input.icon !== undefined) {
      product.restyle(this.restyleInput(input));
    }
    if (input.sortOrder !== undefined) {
      product.moveTo(input.sortOrder);
    }
    if (input.isFavorite !== undefined) {
      product.markFavorite(input.isFavorite);
    }
    if (input.isActive === true) {
      product.activate();
    } else if (input.isActive === false) {
      product.deactivate();
    }
    if (input.trackStock !== undefined) {
      product.setTrackStock(input.trackStock);
    }
    if (typeof input.stockQty === 'number') {
      product.setStock(input.stockQty);
    }
  }

  private restyleInput(input: UpdateProductInput): {
    color?: string | null;
    icon?: string | null;
  } {
    return {
      ...(input.color === undefined ? {} : { color: input.color }),
      ...(input.icon === undefined ? {} : { icon: input.icon }),
    };
  }
}
