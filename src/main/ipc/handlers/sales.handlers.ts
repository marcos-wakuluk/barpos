import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type ProductId, type SaleId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { SaleSummary } from '@core/features/sales/application/register-sale/sale-summary.js';
import { renderTicket } from '@core/features/printing/domain/render-ticket.js';
import type { Application } from '../../bootstrap/application.js';
import { toSaleDto } from '../../sales/sales.presenter.js';
import { toTicketData } from '../../printing/ticket-data.presenter.js';
import type { IpcContext } from '../ipc-context.js';
import type { IpcRouter } from '../ipc-router.js';

const actorOf = (ctx: IpcContext): AuthSession => {
  if (ctx.session === null) {
    throw AuthErrors.sessionRequired();
  }
  return ctx.session;
};

/**
 * Encola el ticket de la venta. Nunca puede tirar abajo la venta ya
 * registrada: si algo sale mal armando el ticket, se registra el error y se
 * sigue — la regla es "la venta nunca falla", no "el ticket nunca falla".
 */
const enqueueTicket = async (
  app: Application,
  sale: SaleSummary,
  actor: AuthSession,
): Promise<void> => {
  try {
    const template = unwrap(await app.printing.getOrCreateTemplate.execute());
    const payload = renderTicket(toTicketData(sale, template, actor.fullName), {
      paperWidth: template.paperWidth,
      copies: template.copies,
      kickCashDrawer: true,
    });
    await app.printing.enqueue.execute({
      payload,
      saleId: sale.id,
      templateId: template.id,
      kind: 'TICKET',
    });
  } catch (error) {
    app.context.logger.error('No se pudo encolar el ticket de la venta', error);
  }
};

export const registerSalesHandlers = (router: IpcRouter, app: Application): void => {
  const { sales } = app;

  router
    .register('sales.register', async (input, ctx) => {
      const actor = actorOf(ctx);
      const sale = unwrap(
        await sales.registerSale.execute({
          actor,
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
      );

      await enqueueTicket(app, sale, actor);
      return toSaleDto(sale);
    })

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
