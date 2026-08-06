import type { UseCase } from '../../../../shared/application/use-case.js';
import type { SiteId } from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { ok, type Result } from '../../../../shared/kernel/result.js';
import type { ProductRepository } from '../../domain/ports/product.repository.js';
import { toProductSummary, type ProductSummary } from './product-summary.js';

export class ListProductsUseCase implements UseCase<void, readonly ProductSummary[]> {
  constructor(
    private readonly products: ProductRepository,
    private readonly siteId: SiteId,
  ) {}

  async execute(): Promise<Result<readonly ProductSummary[], AppError>> {
    const products = await this.products.listAll(this.siteId);
    return ok(products.map(toProductSummary));
  }
}
