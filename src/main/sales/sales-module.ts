import { RegisterSaleUseCase } from '@core/features/sales/application/register-sale/register-sale.usecase.js';
import type { RegisterSaleDependencies } from '@core/features/sales/application/register-sale/register-sale.deps.js';
import { VoidSaleUseCase } from '@core/features/sales/application/void-sale/void-sale.usecase.js';
import type { VoidSaleDependencies } from '@core/features/sales/application/void-sale/void-sale.deps.js';
import type { DeviceId, SiteId } from '@core/shared/kernel/branded-id.js';
import type { AppContext } from '../bootstrap/app-context.js';
import type { DomainContainer } from '../bootstrap/container.js';

export interface SalesModule {
  readonly registerSale: RegisterSaleUseCase;
  readonly voidSale: VoidSaleUseCase;
}

export const createSalesModule = (
  context: AppContext,
  container: DomainContainer,
  siteId: SiteId,
  deviceId: DeviceId,
): SalesModule => {
  const { repositories, unitOfWork } = container;

  const registerDeps: RegisterSaleDependencies = {
    sales: repositories.sales,
    cashSessions: repositories.cashSessions,
    products: repositories.products,
    categories: repositories.categories,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
    siteId,
    deviceId,
  };

  const voidDeps: VoidSaleDependencies = {
    sales: repositories.sales,
    cashSessions: repositories.cashSessions,
    products: repositories.products,
    clock: context.clock,
    ids: context.ids,
    unitOfWork,
  };

  return {
    registerSale: new RegisterSaleUseCase(registerDeps),
    voidSale: new VoidSaleUseCase(voidDeps),
  };
};
