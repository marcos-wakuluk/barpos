import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type CashSessionId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { Application } from '../../bootstrap/application.js';
import { toCashSessionDto, toMovementDto } from '../../cash-session/cash-session.presenter.js';
import type { IpcContext } from '../ipc-context.js';
import type { IpcRouter } from '../ipc-router.js';

const actorOf = (ctx: IpcContext): AuthSession => {
  if (ctx.session === null) {
    throw AuthErrors.sessionRequired();
  }
  return ctx.session;
};

export const registerCashSessionHandlers = (router: IpcRouter, app: Application): void => {
  registerSessionHandlers(router, app);
  registerMovementHandlers(router, app);
};

const registerSessionHandlers = (router: IpcRouter, app: Application): void => {
  const { cashSession, backup } = app;

  router
    .register('cash.session.current', async () => {
      const summary = unwrap(await cashSession.getOpenSession.execute());
      return summary === null ? null : toCashSessionDto(summary);
    })

    .register('cash.session.open', async (input, ctx) =>
      toCashSessionDto(
        unwrap(
          await cashSession.openSession.execute({
            actor: actorOf(ctx),
            openingCents: input.openingCents,
          }),
        ),
      ),
    )

    .register('cash.session.close', async (input, ctx) => {
      const closed = unwrap(
        await cashSession.closeSession.execute({
          actor: actorOf(ctx),
          countedCents: input.countedCents,
          note: input.note ?? null,
        }),
      );
      // Sin `await`: el cierre no espera a la copia ni falla si ella falla.
      void backup.automatic.onCashClose();
      return closed;
    })

    .register('cash.session.peek', async () => unwrap(await cashSession.peekSession.execute()))

    .register('cash.session.forceClose', async (input, ctx) => {
      const closed = unwrap(
        await cashSession.forceCloseSession.execute({
          actor: actorOf(ctx),
          sessionId: asId<CashSessionId>(input.sessionId),
          reason: input.reason,
        }),
      );
      void backup.automatic.onCashClose();
      return toCashSessionDto(closed);
    })

    .register('cash.session.orphans', async () =>
      unwrap(await cashSession.listOrphanSessions.execute()).map(toCashSessionDto),
    );
};

const registerMovementHandlers = (router: IpcRouter, app: Application): void => {
  const { cashSession } = app;

  router
    .register('cash.movements.list', async () =>
      unwrap(await cashSession.listMovements.execute()).map(toMovementDto),
    )

    .register('cash.movements.add', async (input, ctx) =>
      toMovementDto(
        unwrap(
          await cashSession.addMovement.execute({
            actor: actorOf(ctx),
            type: input.type,
            amountCents: input.amountCents,
            reason: input.reason,
          }),
        ),
      ),
    );
};
