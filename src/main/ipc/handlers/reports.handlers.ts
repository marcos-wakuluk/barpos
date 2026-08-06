import { unwrap } from '@core/shared/kernel/result.js';
import type { Application } from '../../bootstrap/application.js';
import {
  toDailySummaryDto,
  toSessionHistoryPageDto,
  toVoidRowDto,
} from '../../reports/reports.presenter.js';
import type { IpcRouter } from '../ipc-router.js';

export const registerReportsHandlers = (router: IpcRouter, app: Application): void => {
  const { reports } = app;

  router
    .register('reports.daily', async (input) =>
      toDailySummaryDto(
        unwrap(await reports.dailySummary.execute({ businessDate: new Date(input.businessDate) })),
      ),
    )

    .register('reports.range', async (input) =>
      unwrap(
        await reports.rangeSummary.execute({ from: new Date(input.from), to: new Date(input.to) }),
      ).map((row) => ({ ...row, businessDate: row.businessDate.toISOString() })),
    )

    .register('reports.sessions', async (input) =>
      toSessionHistoryPageDto(
        unwrap(
          await reports.sessionHistory.execute({
            from: new Date(input.from),
            to: new Date(input.to),
            ...(input.offset === undefined && input.limit === undefined
              ? {}
              : { pagination: { offset: input.offset ?? 0, limit: input.limit ?? 50 } }),
          }),
        ),
      ),
    )

    .register('reports.voids', async (input) =>
      unwrap(
        await reports.voidsReport.execute({ from: new Date(input.from), to: new Date(input.to) }),
      ).map(toVoidRowDto),
    );
};
