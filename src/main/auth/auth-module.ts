import { AuthenticateService } from '@core/features/auth/application/login/authenticate.service.js';
import { AuthorizeUseCase } from '@core/features/auth/application/authorize/authorize.usecase.js';
import { ChangePinUseCase } from '@core/features/auth/application/change-pin/change-pin.usecase.js';
import { ListRolesUseCase } from '@core/features/auth/application/users/list-roles.usecase.js';
import { ListUsersUseCase } from '@core/features/auth/application/users/list-users.usecase.js';
import { LoginUseCase } from '@core/features/auth/application/login/login.usecase.js';
import { LogoutUseCase } from '@core/features/auth/application/logout/logout.usecase.js';
import { CreateUserUseCase } from '@core/features/auth/application/users/create-user.usecase.js';
import { ResetPinUseCase } from '@core/features/auth/application/users/reset-pin.usecase.js';
import { UpdateUserUseCase } from '@core/features/auth/application/users/update-user.usecase.js';
import type { UserAdminDependencies } from '@core/features/auth/application/users/user-admin.deps.js';
import { asId, type SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface AuthModule {
  readonly login: LoginUseCase;
  readonly logout: LogoutUseCase;
  readonly changePin: ChangePinUseCase;
  readonly authorize: AuthorizeUseCase;
  readonly createUser: CreateUserUseCase;
  readonly updateUser: UpdateUserUseCase;
  readonly resetPin: ResetPinUseCase;
  readonly listUsers: ListUsersUseCase;
  readonly listRoles: ListRolesUseCase;
  readonly siteId: SiteId;
}

/**
 * Cablea los casos de uso de autenticacion.
 *
 * Se construye DESPUES del provisionamiento porque necesita el `siteId` real de
 * la instalacion: sin sitio no hay usuarios contra los que autenticar.
 */
export const createAuthModule = (
  context: AppContext,
  container: DomainContainer,
  rawSiteId: string,
): AuthModule => {
  const siteId = asId<SiteId>(rawSiteId);
  const deviceName = context.config.get().device.name;
  const { repositories, unitOfWork, hasher } = container;

  const authenticator = new AuthenticateService({
    users: repositories.users,
    roles: repositories.roles,
    hasher,
    audit: repositories.audit,
    clock: context.clock,
    ids: context.ids,
    siteId,
    deviceName,
  });

  const userAdmin: UserAdminDependencies = {
    users: repositories.users,
    roles: repositories.roles,
    hasher,
    audit: repositories.audit,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
    siteId,
    deviceName,
  };

  return {
    login: new LoginUseCase({ authenticator, settings: container.settings, unitOfWork }),
    logout: new LogoutUseCase(repositories.audit, context.clock, context.ids, deviceName),
    changePin: new ChangePinUseCase({
      users: repositories.users,
      roles: repositories.roles,
      hasher,
      settings: container.settings,
      audit: repositories.audit,
      clock: context.clock,
      ids: context.ids,
      unitOfWork,
      deviceName,
    }),
    authorize: new AuthorizeUseCase({
      authenticator,
      audit: repositories.audit,
      clock: context.clock,
      ids: context.ids,
      unitOfWork,
      deviceName,
    }),
    createUser: new CreateUserUseCase(userAdmin),
    updateUser: new UpdateUserUseCase(userAdmin),
    resetPin: new ResetPinUseCase(userAdmin),
    listUsers: new ListUsersUseCase(repositories.users, repositories.roles, context.clock, siteId),
    listRoles: new ListRolesUseCase(repositories.roles),
    siteId,
  };
};
