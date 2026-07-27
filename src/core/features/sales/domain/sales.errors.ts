import { BusinessRuleError, ConflictError, NotFoundError } from '../../../shared/kernel/errors.js';

export const SalesErrors = {
  saleNotFound: (id: string): NotFoundError =>
    new NotFoundError('SALE_NOT_FOUND', 'Venta inexistente', { id }),

  emptySale: (): BusinessRuleError =>
    new BusinessRuleError('SALE_EMPTY', 'La venta necesita al menos un producto'),

  invalidQuantity: (quantity: number): BusinessRuleError =>
    new BusinessRuleError('SALE_INVALID_QUANTITY', 'La cantidad debe ser un entero mayor a cero', {
      quantity,
    }),

  discountExceedsLine: (): BusinessRuleError =>
    new BusinessRuleError('SALE_DISCOUNT_EXCEEDS_LINE', 'El descuento no puede superar el importe'),

  negativeTotal: (): BusinessRuleError =>
    new BusinessRuleError('SALE_NEGATIVE_TOTAL', 'El total de la venta no puede ser negativo'),

  paymentMismatch: (totalCents: number, paidCents: number): BusinessRuleError =>
    new BusinessRuleError('SALE_PAYMENT_MISMATCH', 'Lo pagado no coincide con el total', {
      totalCents,
      paidCents,
    }),

  insufficientTender: (): BusinessRuleError =>
    new BusinessRuleError('SALE_INSUFFICIENT_TENDER', 'El efectivo entregado es menor al importe'),

  alreadyVoided: (id: string): ConflictError =>
    new ConflictError('SALE_ALREADY_VOIDED', 'La venta ya fue anulada', { id }),

  cannotVoidVoid: (): ConflictError =>
    new ConflictError('SALE_CANNOT_VOID_VOID', 'Una anulacion no se puede anular'),

  voidReasonRequired: (): BusinessRuleError =>
    new BusinessRuleError('SALE_VOID_REASON_REQUIRED', 'La anulacion necesita un motivo'),

  voidFromClosedSession: (): ConflictError =>
    new ConflictError(
      'SALE_VOID_CLOSED_SESSION',
      'No se puede anular una venta de un turno ya cerrado',
    ),
};
