import { BusinessRuleError, ConflictError, NotFoundError } from '../../../shared/kernel/errors.js';

export const CashErrors = {
  sessionNotFound: (id: string): NotFoundError =>
    new NotFoundError('CASH_SESSION_NOT_FOUND', 'Sesion de caja inexistente', { id }),

  noOpenSession: (deviceId: string): ConflictError =>
    new ConflictError('CASH_NO_OPEN_SESSION', 'No hay una caja abierta en este puesto', {
      deviceId,
    }),

  sessionAlreadyOpen: (sessionId: string): ConflictError =>
    new ConflictError('CASH_SESSION_ALREADY_OPEN', 'Ya hay una caja abierta en este puesto', {
      sessionId,
    }),

  sessionClosed: (id: string): ConflictError =>
    new ConflictError('CASH_SESSION_CLOSED', 'La sesion de caja ya esta cerrada', { id }),

  negativeOpeningFloat: (): BusinessRuleError =>
    new BusinessRuleError('CASH_NEGATIVE_OPENING', 'El fondo inicial no puede ser negativo'),

  negativeCount: (): BusinessRuleError =>
    new BusinessRuleError('CASH_NEGATIVE_COUNT', 'El efectivo contado no puede ser negativo'),

  movementNotPositive: (): BusinessRuleError =>
    new BusinessRuleError(
      'CASH_MOVEMENT_NOT_POSITIVE',
      'El importe del movimiento debe ser mayor a cero',
    ),

  reasonRequired: (): BusinessRuleError =>
    new BusinessRuleError('CASH_REASON_REQUIRED', 'El movimiento necesita un motivo'),

  closingNoteRequired: (differenceCents: number): BusinessRuleError =>
    new BusinessRuleError(
      'CASH_CLOSING_NOTE_REQUIRED',
      'La diferencia supera el umbral: hay que justificar el cierre',
      { differenceCents },
    ),

  insufficientCash: (availableCents: number, requestedCents: number): BusinessRuleError =>
    new BusinessRuleError(
      'CASH_INSUFFICIENT_FUNDS',
      'No hay suficiente efectivo en el cajon para ese movimiento',
      { availableCents, requestedCents },
    ),
};
