import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type RoleId, type UserId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { AuthSession } from '@core/features/auth/application/auth-session.js';
import type { Application } from '../../bootstrap/application.js';
import { toRoleDto, toUserDto } from '../../auth/session.presenter.js';
import type { IpcContext } from '../ipc-context.js';
import type { IpcRouter } from '../ipc-router.js';

/** La guarda de acceso ya verifico el permiso; esto solo estrecha el tipo. */
const actorOf = (ctx: IpcContext): AuthSession => {
  if (ctx.session === null) {
    throw AuthErrors.sessionRequired();
  }
  return ctx.session;
};

export const registerUserHandlers = (router: IpcRouter, app: Application): void => {
  const { auth, session, events } = app;

  router
    .register('users.list', async () => unwrap(await auth.listUsers.execute()).map(toUserDto))

    .register('roles.list', async () => unwrap(await auth.listRoles.execute()).map(toRoleDto))

    .register('users.create', async (input, ctx) =>
      toUserDto(
        unwrap(
          await auth.createUser.execute({
            actor: actorOf(ctx),
            fullName: input.fullName,
            username: input.username,
            pin: input.pin,
            roleId: asId<RoleId>(input.roleId),
          }),
        ),
      ),
    )

    .register('users.update', async (input, ctx) => {
      const actor = actorOf(ctx);
      const summary = unwrap(
        await auth.updateUser.execute({
          actor,
          userId: asId<UserId>(input.userId),
          ...(input.fullName === undefined ? {} : { fullName: input.fullName }),
          ...(input.roleId === undefined ? {} : { roleId: asId<RoleId>(input.roleId) }),
          ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
          ...(input.unlock === undefined ? {} : { unlock: input.unlock }),
        }),
      );

      // Si un administrador se desactiva o se degrada a si mismo, su sesion deja
      // de ser valida en el acto: seguir operando con permisos que ya no tiene
      // seria exactamente el agujero que esta regla evita.
      if (summary.id === actor.userId && (!summary.isActive || summary.roleId !== actor.roleId)) {
        session.end('logout');
        events.emit('auth.sessionChanged', { session: null, reason: 'logout' });
      }

      return toUserDto(summary);
    })

    .register('users.resetPin', async (input, ctx) => {
      unwrap(
        await auth.resetPin.execute({
          actor: actorOf(ctx),
          userId: asId<UserId>(input.userId),
          newPin: input.newPin,
        }),
      );
    });
};
