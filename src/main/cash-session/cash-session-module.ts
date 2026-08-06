import { AddMovementUseCase } from '@core/features/cash-session/application/movements/add-movement.usecase.js';
import { ListMovementsUseCase } from '@core/features/cash-session/application/movements/list-movements.usecase.js';
import { CloseCashSessionUseCase } from '@core/features/cash-session/application/session/close-cash-session.usecase.js';
import { ForceCloseSessionUseCase } from '@core/features/cash-session/application/session/force-close-session.usecase.js';
import { GetOpenSessionUseCase } from '@core/features/cash-session/application/session/get-open-session.usecase.js';
import { ListOrphanSessionsUseCase } from '@core/features/cash-session/application/session/list-orphan-sessions.usecase.js';
import { OpenCashSessionUseCase } from '@core/features/cash-session/application/session/open-cash-session.usecase.js';
import { PeekCashSessionUseCase } from '@core/features/cash-session/application/session/peek-cash-session.usecase.js';
import type { SessionAdminDependencies } from '@core/features/cash-session/application/session/session-admin.deps.js';
import type { DeviceId, SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

/** Diferencia de arqueo por debajo de la cual el cierre no exige nota. */
const DEFAULT_DIFFERENCE_THRESHOLD_CENTS = 100000;

export interface CashSessionModule {
  readonly getOpenSession: GetOpenSessionUseCase;
  readonly openSession: OpenCashSessionUseCase;
  readonly closeSession: CloseCashSessionUseCase;
  readonly peekSession: PeekCashSessionUseCase;
  readonly forceCloseSession: ForceCloseSessionUseCase;
  readonly listOrphanSessions: ListOrphanSessionsUseCase;
  readonly addMovement: AddMovementUseCase;
  readonly listMovements: ListMovementsUseCase;
}

export const createCashSessionModule = (
  context: AppContext,
  container: DomainContainer,
  siteId: SiteId,
  deviceId: DeviceId,
): CashSessionModule => {
  const { repositories, unitOfWork } = container;
  const deviceName = context.config.get().device.name;

  const deps: SessionAdminDependencies = {
    cashSessions: repositories.cashSessions,
    audit: repositories.audit,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
    siteId,
    deviceId,
    deviceName,
    differenceThresholdCents: DEFAULT_DIFFERENCE_THRESHOLD_CENTS,
  };

  return {
    getOpenSession: new GetOpenSessionUseCase(repositories.cashSessions, deviceId),
    openSession: new OpenCashSessionUseCase(deps),
    closeSession: new CloseCashSessionUseCase(deps),
    peekSession: new PeekCashSessionUseCase(repositories.cashSessions, deviceId),
    forceCloseSession: new ForceCloseSessionUseCase(deps),
    listOrphanSessions: new ListOrphanSessionsUseCase(
      repositories.cashSessions,
      context.clock,
      siteId,
    ),
    addMovement: new AddMovementUseCase(deps),
    listMovements: new ListMovementsUseCase(repositories.cashSessions, deviceId),
  };
};
