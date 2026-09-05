import type { UseCase } from '../../../../shared/application/use-case.js';
import { Money } from '../../../../shared/domain/money.js';
import {
  asId,
  type PaymentId,
  type ProductId,
  type SaleId,
  type SaleLineId,
} from '../../../../shared/kernel/branded-id.js';
import type { AppError } from '../../../../shared/kernel/errors.js';
import { err, ok, type Result } from '../../../../shared/kernel/result.js';
import type { AuthSession } from '../../../auth/application/auth-session.js';
import { CatalogErrors } from '../../../catalog/domain/catalog.errors.js';
import { CashErrors } from '../../../cash-session/domain/cash.errors.js';
import { Payment, type PaymentMethod } from '../../domain/payment.vo.js';
import { Sale } from '../../domain/sale.entity.js';
import { SaleLine } from '../../domain/sale-line.vo.js';
import { SalesErrors } from '../../domain/sales.errors.js';
import type { RegisterSaleDependencies } from './register-sale.deps.js';
import { toSaleSummary, type SaleSummary } from './sale-summary.js';

export interface RegisterSaleLineInput {
  readonly productId: ProductId;
  readonly quantity: number;
}

export interface RegisterSalePaymentInput {
  readonly method: PaymentMethod;
  readonly amountCents: number;
  readonly tenderedCents?: number | null;
}

export interface RegisterSaleInput {
  readonly actor: AuthSession;
  readonly lines: readonly RegisterSaleLineInput[];
  readonly payments: readonly RegisterSalePaymentInput[];
  /** Clave de idempotencia: un doble-toque en la pantalla no debe duplicar la venta. */
  readonly clientRequestId: string;
}

/**
 * Registra una venta completa. Es el camino critico del producto: cada boton
 * tocado en el POS termina aca (docs/07, EP-5).
 */
export class RegisterSaleUseCase implements UseCase<RegisterSaleInput, SaleSummary> {
  constructor(private readonly deps: RegisterSaleDependencies) {}

  async execute(input: RegisterSaleInput): Promise<Result<SaleSummary, AppError>> {
    // La transaccion es durable: una venta que se pierde en un corte de luz es
    // exactamente lo que "la venta nunca falla" prohibe (docs/02, ADR-005).
    return this.deps.unitOfWork.run(
      async () => {
        const existing = await this.deps.sales.findByClientRequestId(input.clientRequestId);
        if (existing !== null) {
          return ok(toSaleSummary(existing));
        }

        const session = await this.deps.cashSessions.findOpenByDevice(this.deps.deviceId);
        if (session === null) {
          return err(CashErrors.noOpenSession(this.deps.deviceId));
        }
        session.assertOpen();

        if (input.lines.length === 0) {
          return err(SalesErrors.emptySale());
        }

        const lines = await this.buildLines(input.lines);
        if (!lines.ok) {
          return err(lines.error);
        }

        const payments = this.buildPayments(input.payments);
        const now = this.deps.clock.now();
        const saleNumber = await this.deps.sales.nextSaleNumber(session.id);

        const sale = Sale.register({
          identity: {
            id: asId<SaleId>(this.deps.ids.next()),
            siteId: this.deps.siteId,
            deviceId: this.deps.deviceId,
            sessionId: session.id,
            saleNumber,
            businessDate: session.businessDate,
            cashierId: input.actor.userId,
          },
          lines: lines.value,
          payments,
          now,
          clientRequestId: input.clientRequestId,
        });

        await this.deps.sales.insert(sale);

        return ok(toSaleSummary(sale));
      },
      { durable: true },
    );
  }

  private async buildLines(
    inputs: readonly RegisterSaleLineInput[],
  ): Promise<Result<SaleLine[], AppError>> {
    const lines: SaleLine[] = [];
    let lineOrder = 0;

    for (const lineInput of inputs) {
      const product = await this.deps.products.findById(lineInput.productId);
      if (product === null) {
        return err(CatalogErrors.productNotFound(lineInput.productId));
      }
      const category = await this.deps.categories.findById(product.categoryId);

      // Descuenta el stock dentro de la misma transaccion que registra la venta.
      product.decrementStock(lineInput.quantity);
      await this.deps.products.save(product);

      lines.push(
        SaleLine.create({
          id: asId<SaleLineId>(this.deps.ids.next()),
          productId: product.id,
          productName: product.name,
          categoryName: category?.name ?? '',
          unitPrice: product.price,
          quantity: lineInput.quantity,
          lineOrder: lineOrder++,
        }),
      );
    }

    return ok(lines);
  }

  private buildPayments(inputs: readonly RegisterSalePaymentInput[]): Payment[] {
    return inputs.map((payment) =>
      Payment.create({
        id: asId<PaymentId>(this.deps.ids.next()),
        method: payment.method,
        amount: Money.fromCents(payment.amountCents),
        tendered: payment.tenderedCents == null ? null : Money.fromCents(payment.tenderedCents),
      }),
    );
  }
}
