import type { UseCase } from '../../../../shared/application/use-case.js';
import {
  asId,
  type PaymentId,
  type SaleId,
  type SaleLineId,
} from '../../../../shared/kernel/branded-id.js';
import { ForbiddenError, type AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { SalesErrors } from '../../domain/sales.errors.js';
import type { SaleLine } from '../../domain/sale-line.vo.js';
import type { VoidSaleDependencies } from './void-sale.deps.js';
import { toSaleSummary, type SaleSummary } from '../register-sale/sale-summary.js';

export interface VoidSaleInput {
  readonly actor: AuthSession;
  readonly saleId: SaleId;
  readonly reason: string;
}

/**
 * Anula una venta. Quien no la vendio necesita el permiso `sale.void.any`
 * (docs/07, S-08): un cajero solo puede deshacer lo suyo, y solo un encargado
 * puede deshacer lo de otro.
 */
export class VoidSaleUseCase implements UseCase<VoidSaleInput, SaleSummary> {
  constructor(private readonly deps: VoidSaleDependencies) {}

  async execute(input: VoidSaleInput): Promise<Result<SaleSummary, AppError>> {
    return this.deps.unitOfWork.run(async () => {
      const sale = await this.deps.sales.findById(input.saleId);
      if (sale === null) {
        return err(SalesErrors.saleNotFound(input.saleId));
      }

      const authorization = this.authorize(sale.identity.cashierId, input.actor);
      if (authorization !== null) {
        return err(authorization);
      }

      const session = await this.deps.cashSessions.findById(sale.identity.sessionId);
      if (session?.isOpen !== true) {
        return err(SalesErrors.voidFromClosedSession());
      }

      const now = this.deps.clock.now();

      // Repone el stock de la venta original antes de registrarla como anulada.
      await this.restoreStock(sale.lines, sale.voidsSaleId);

      const voidEntry = sale.voidWith({
        identity: {
          id: asId<SaleId>(this.deps.ids.next()),
          siteId: sale.identity.siteId,
          deviceId: sale.identity.deviceId,
          sessionId: sale.identity.sessionId,
          saleNumber: await this.deps.sales.nextSaleNumber(sale.identity.sessionId),
          businessDate: sale.identity.businessDate,
          cashierId: input.actor.userId,
        },
        reason: input.reason,
        authorizedById: input.actor.userId,
        now,
        lineIds: sale.lines.map(() => asId<SaleLineId>(this.deps.ids.next())),
        paymentIds: sale.payments.map(() => asId<PaymentId>(this.deps.ids.next())),
      });

      await this.deps.sales.insert(voidEntry);
      await this.deps.sales.markVoided(sale.id);

      return ok(toSaleSummary(voidEntry));
    });
  }

  private authorize(cashierId: string, actor: AuthSession): AppError | null {
    if (actor.isAdmin || actor.userId === cashierId) {
      return actor.isAdmin || actor.permissions.includes('sale.void.own')
        ? null
        : new ForbiddenError('SALE_VOID_FORBIDDEN', 'No tenes permiso para anular ventas');
    }
    return actor.permissions.includes('sale.void.any')
      ? null
      : new ForbiddenError(
          'SALE_VOID_FORBIDDEN',
          'Solo un encargado puede anular una venta de otro cajero',
        );
  }

  /** Repone el stock descontado en la venta que se anula. */
  private async restoreStock(lines: readonly SaleLine[], voidId: SaleId | null): Promise<void> {
    if (voidId !== null) {
      // Es la contrapartida de una venta ya anulada: nada para reponer.
      return;
    }
    for (const line of lines) {
      const product = await this.deps.products.findById(line.productId);
      if (product === null) {
        continue;
      }
      product.incrementStock(line.quantity);
      await this.deps.products.save(product);
    }
  }
}
