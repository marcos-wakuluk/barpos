import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { asId, type AuditLogId, type ProductId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import type { ProductAdminDependencies } from './product-admin.deps.js';
import { toProductSummary, type ProductSummary } from './product-summary.js';

export interface ArchiveProductInput {
  readonly actor: AuthSession;
  readonly productId: ProductId;
}

export class ArchiveProductUseCase implements UseCase<ArchiveProductInput, ProductSummary> {
  constructor(private readonly deps: ProductAdminDependencies) {}

  async execute(input: ArchiveProductInput): Promise<Result<ProductSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const product = await this.deps.products.findById(input.productId);
      if (product === null) {
        return err(CatalogErrors.productNotFound(input.productId));
      }

      const now = this.deps.clock.now();
      product.archive(now);
      await this.deps.products.save(product);
      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.PRODUCT_ARCHIVED,
        entityType: 'Product',
        entityId: product.id,
        metadata: { name: product.name, by: input.actor.username },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toProductSummary(product));
    });
  }
}
