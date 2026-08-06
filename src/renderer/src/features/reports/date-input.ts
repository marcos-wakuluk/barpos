/** Fecha de hoy en formato `yyyy-mm-dd`, para inicializar los inputs nativos. */
export const todayInputValue = (): string => new Date().toISOString().slice(0, 10);

/** El input nativo de fecha entrega `yyyy-mm-dd` en hora local; se ancla a medianoche UTC
 * para que coincida con `businessDate`, que en el core tambien vive en UTC. */
export const parseDateInput = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

/** Fin de rango exclusivo: el dia elegido completo, hasta la medianoche siguiente. */
export const endOfDayInputValue = (value: string): Date =>
  new Date(parseDateInput(value).getTime() + 24 * 60 * 60 * 1000);
