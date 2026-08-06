import { AuditAction } from '../../../audit/domain/audit-entry.js';
import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import { asId, type AuditLogId, type ProductId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../domain/catalog.errors.js';
import type { ProductAdminDependencies } from './product-admin.deps.js';
import { toProductSummary, type ProductSummary } from './product-summary.js';

export interface ChangePriceInput {
  readonly actor: AuthSession;
  readonly productId: ProductId;
  readonly priceCents: number;
}

/** Cambia el precio y deja el historial: separado del resto porque requiere el
 * permiso `catalog.price`, mas restrictivo que `catalog.write` (docs/07). */
export class ChangePriceUseCase implements UseCase<ChangePriceInput, ProductSummary> {
  constructor(private readonly deps: ProductAdminDependencies) {}

  async execute(input: ChangePriceInput): Promise<Result<ProductSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const product = await this.deps.products.findById(input.productId);
      if (product === null) {
        return err(CatalogErrors.productNotFound(input.productId));
      }

      const oldCents = product.price.cents;
      const newPrice = Money.fromCents(input.priceCents);
      const now = this.deps.clock.now();
      product.changePrice(newPrice, input.actor.userId, now);

      await this.deps.products.save(product);
      if (newPrice.cents !== oldCents) {
        await this.deps.products.recordPriceChange({
          id: this.deps.ids.next(),
          productId: product.id,
          oldCents,
          newCents: newPrice.cents,
          changedBy: input.actor.userId,
          changedAt: now,
        });
      }

      await this.deps.audit.append({
        id: asId<AuditLogId>(this.deps.ids.next()),
        siteId: this.deps.siteId,
        userId: input.actor.userId,
        action: AuditAction.PRODUCT_PRICE_CHANGED,
        entityType: 'Product',
        entityId: product.id,
        metadata: {
          name: product.name,
          oldCents,
          newCents: newPrice.cents,
          by: input.actor.username,
        },
        deviceName: this.deps.deviceName,
        createdAt: now,
      });

      return ok(toProductSummary(product));
    });
  }
}
