import { BrowserWindow } from 'electron';
import { unwrap } from '@core/shared/kernel/result.js';
import { buildTicketLines } from '@core/features/printing/domain/ticket-layout.js';
import { columnsFor } from '@core/features/printing/domain/ticket-data.js';
import { renderTicket } from '@core/features/printing/domain/render-ticket.js';
import type { TicketData } from '@core/features/printing/domain/ticket-data.js';
import type { TicketTemplate } from '@core/features/printing/domain/ticket-template.js';
import type { PrintJobDto } from '@contracts/dto/printing.dto.js';
import type { Application } from '../../bootstrap/application.js';
import { toPrintJobDto, toTemplateDto } from '../../printing/printing.presenter.js';
import type { IpcRouter } from '../ipc-router.js';

/** Venta ficticia para probar la plantilla sin haber cobrado nada todavia. */
const sampleTicketData = (template: TicketTemplate, now: Date): TicketData => ({
  header: template.header,
  footer: template.footer,
  saleNumber: 0,
  occurredAt: now,
  cashierName: 'Prueba de impresion',
  showTime: template.showTime,
  showCashier: template.showCashier,
  lines: [
    { name: 'Producto de prueba', quantity: 1, unitCents: 100000, totalCents: 100000 },
    { name: 'Otro producto', quantity: 2, unitCents: 50000, totalCents: 100000 },
  ],
  subtotalCents: 200000,
  discountCents: 0,
  totalCents: 200000,
  payments: [{ method: 'CASH', amountCents: 200000 }],
  changeCents: 0,
});

/**
 * Encola el ticket de prueba y lo procesa en el momento (no espera al
 * vigilante de la cola, que corre cada 5s): asi "Imprimir de prueba" devuelve
 * el resultado real (impreso o el error puntual) al toque, en vez de un
 * "encolado" generico que obliga a ir a revisar la tabla de abajo.
 */
const runTestPrint = async (app: Application): Promise<PrintJobDto> => {
  const { printing } = app;
  const template = unwrap(await printing.getOrCreateTemplate.execute());
  const data = sampleTicketData(template, app.context.clock.now());
  const payload = renderTicket(data, {
    paperWidth: template.paperWidth,
    copies: 1,
    kickCashDrawer: false,
  });
  const jobId = unwrap(
    await printing.enqueue.execute({ payload, templateId: template.id, kind: 'TEST' }),
  );
  await printing.processQueue.execute();
  const job = await printing.listJobs.execute();
  const created = unwrap(job).find((j) => j.id === jobId);
  if (created === undefined) {
    throw new Error('No se encontro el trabajo de prueba recien creado');
  }
  return toPrintJobDto(created);
};

export const registerPrintingHandlers = (router: IpcRouter, app: Application): void => {
  const { printing } = app;

  router
    .register('printing.template.get', async () =>
      toTemplateDto(unwrap(await printing.getOrCreateTemplate.execute())),
    )

    .register('printing.template.update', async (input) =>
      toTemplateDto(
        unwrap(
          await printing.updateTemplate.execute({
            ...(input.name === undefined ? {} : { name: input.name }),
            ...(input.paperWidth === undefined ? {} : { paperWidth: input.paperWidth }),
            ...(input.header === undefined ? {} : { header: input.header }),
            ...(input.footer === undefined ? {} : { footer: input.footer }),
            ...(input.showTime === undefined ? {} : { showTime: input.showTime }),
            ...(input.showCashier === undefined ? {} : { showCashier: input.showCashier }),
            ...(input.copies === undefined ? {} : { copies: input.copies }),
          }),
        ),
      ),
    )

    .register('printing.jobs.list', async () =>
      unwrap(await printing.listJobs.execute()).map(toPrintJobDto),
    )

    .register('printing.preview', async () => {
      const template = unwrap(await printing.getOrCreateTemplate.execute());
      const data = sampleTicketData(template, app.context.clock.now());
      const lines = buildTicketLines(data, columnsFor(template.paperWidth));
      return { text: lines.join('\n') };
    })

    .register('printing.testPrint', async () => runTestPrint(app))

    .register('printing.printers.list', async () => {
      const [window] = BrowserWindow.getAllWindows();
      if (window === undefined) {
        return [];
      }
      const printers = await window.webContents.getPrintersAsync();
      return printers.map((printer) => ({
        name: printer.name,
        displayName: printer.displayName,
      }));
    });
};
