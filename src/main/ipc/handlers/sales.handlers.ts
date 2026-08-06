import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type ProductId, type SaleId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { Application } from '../../bootstrap/application.js';
import { toSaleDto } from '../../sales/sales.presenter.js';
import type { IpcContext } from '../ipc-context.js';
import type { IpcRouter } from '../ipc-router.js';

const actorOf = (ctx: IpcContext): AuthSession => {
  if (ctx.session === null) {
    throw AuthErrors.sessionRequired();
  }
  return ctx.session;
};

export const registerSalesHandlers = (router: IpcRouter, app: Application): void => {
  const { sales } = app;

  router
    .register('sales.register', async (input, ctx) =>
      toSaleDto(
        unwrap(
          await sales.registerSale.execute({
            actor: actorOf(ctx),
            lines: input.lines.map((line) => ({
              productId: asId<ProductId>(line.productId),
              quantity: line.quantity,
            })),
            payments: input.payments.map((payment) => ({
              method: payment.method,
              amountCents: payment.amountCents,
              tenderedCents: payment.tenderedCents ?? null,
            })),
            clientRequestId: input.clientRequestId,
          }),
        ),
      ),
    )

    .register('sales.void', async (input, ctx) =>
      toSaleDto(
        unwrap(
          await sales.voidSale.execute({
            actor: actorOf(ctx),
            saleId: asId<SaleId>(input.saleId),
            reason: input.reason,
          }),
        ),
      ),
    );
};
