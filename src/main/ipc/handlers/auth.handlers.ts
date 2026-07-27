import { unwrap } from '@core/shared/kernel/result.js';
import { asId, type UserId } from '@core/shared/kernel/branded-id.js';
import { AuthErrors } from '@core/features/auth/domain/auth.errors.js';
import type { PermissionName } from '@contracts/dto/auth.dto.js';
import type { Application } from '../../bootstrap/application.js';
import { toSessionDto } from '../../auth/session.presenter.js';
import type { IpcRouter } from '../ipc-router.js';

/**
 * Handlers de autenticacion.
 *
 * Delgados a proposito: traducen del cable al caso de uso y viceversa. Toda la
 * regla vive en `core`. `unwrap` convierte el `Result` en excepcion porque el
 * router ya la mapea al formato de error del contrato: es el unico borde donde
 * ese cambio de estilo corresponde.
 */
export const registerAuthHandlers = (router: IpcRouter, app: Application): void => {
  registerSessionHandlers(router, app);
  registerCredentialHandlers(router, app);
};

/** Canales que consulta o abre la pantalla de login. */
const registerSessionHandlers = (router: IpcRouter, app: Application): void => {
  const { auth, session, events, domain } = app;

  router
    .register('auth.loginCandidates', async () => {
      // Publico: la pantalla tactil muestra los usuarios para tocar en vez de
      // hacer tipear un nombre a las 3 AM. Quien esta frente a la maquina ya ve
      // la barra; no hay informacion nueva que proteger aca.
      const users = await domain.repositories.users.listActive(auth.siteId);
      const roles = await domain.repositories.roles.listAll();
      const roleName = new Map(roles.map((role) => [role.id, role.name]));

      return users.map((user) => ({
        username: user.username,
        fullName: user.fullName,
        roleName: roleName.get(user.roleId) ?? '',
      }));
    })

    .register('auth.login', async (input) => {
      const authenticated = unwrap(await auth.login.execute(input));
      session.start(authenticated);
      events.emit('auth.sessionChanged', {
        session: toSessionDto(authenticated),
        reason: 'login',
      });
      return toSessionDto(authenticated);
    })

    .register('auth.session', () => {
      const current = session.get();
      return current === null ? null : toSessionDto(current);
    })

    .register('auth.logout', async () => {
      const current = session.get();
      if (current !== null) {
        unwrap(await auth.logout.execute({ session: current, reason: 'manual' }));
        session.end('logout');
      }
    });
};

/** Canales que verifican credenciales de nuevo sobre una sesion ya abierta. */
const registerCredentialHandlers = (router: IpcRouter, app: Application): void => {
  const { auth, session, events, context } = app;

  router
    .register('auth.changePin', async (input, ctx) => {
      const current = ctx.session;
      if (current === null) {
        throw AuthErrors.sessionRequired();
      }

      unwrap(
        await auth.changePin.execute({
          userId: asId<UserId>(current.userId),
          currentPin: input.currentPin,
          newPin: input.newPin,
        }),
      );

      // Cambiar el PIN levanta la exigencia sin obligar a re-loguearse: pedirle
      // al cajero que vuelva a entrar justo despues seria fricción sin motivo.
      const refreshed = session.refresh({ mustChangePin: false });
      if (refreshed !== null) {
        events.emit('auth.sessionChanged', {
          session: toSessionDto(refreshed),
          reason: 'pin-changed',
        });
      }
      context.logger.info('PIN actualizado', { username: current.username });
    })

    .register('auth.authorize', async (input) =>
      unwrap(
        await auth.authorize.execute({
          username: input.username,
          pin: input.pin,
          permission: input.permission satisfies PermissionName,
          action: input.action,
        }),
      ),
    );
};
