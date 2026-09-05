import { useState } from 'react';
import { IpcCallError } from '@contracts/ipc/error.js';
import { invoke } from '../../shared/lib/ipc.js';
import type { PaymentMethodChoice } from './use-pos-actions.js';
import type { LastSale } from './ticket.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

export interface BuyNowProduct {
  readonly id: string;
  readonly buttonLabel: string;
  readonly priceCents: number;
}

export interface BuyNowState {
  /** Producto esperando confirmacion, o null si no hay ninguno pedido. */
  readonly pending: BuyNowProduct | null;
  readonly method: PaymentMethodChoice;
  readonly saving: boolean;
  readonly error: string | null;
  readonly request: (product: BuyNowProduct) => void;
  readonly setMethod: (method: PaymentMethodChoice) => void;
  readonly cancel: () => void;
  readonly confirm: () => void;
}

/**
 * Modo un-toque (docs/07, S-04): vende un unico producto ya, sin pasar por el
 * ticket. Pide una confirmacion antes de cobrar (no antes de elegir el
 * producto): asi un toque de mas no cobra algo que nadie pidio, sin agregar
 * la friccion completa del modo acumular.
 */
export const useBuyNow = (onSold: (sale: LastSale) => void): BuyNowState => {
  const [pending, setPending] = useState<BuyNowProduct | null>(null);
  const [method, setMethod] = useState<PaymentMethodChoice>('CASH');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = (): void => {
    if (pending === null) {
      return;
    }
    setSaving(true);
    setError(null);
    const tenderedCents = method === 'CASH' ? pending.priceCents : null;
    invoke('sales.register', {
      lines: [{ productId: pending.id, quantity: 1 }],
      payments: [{ method, amountCents: pending.priceCents, tenderedCents }],
      clientRequestId: crypto.randomUUID(),
    })
      .then((sale) => {
        onSold({
          id: sale.id,
          saleNumber: sale.saleNumber,
          totalCents: sale.totalCents,
          voided: false,
          paymentMethod: sale.payments[0]?.method ?? method,
        });
        setPending(null);
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo vender'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return {
    pending,
    method,
    saving,
    error,
    request: (product) => {
      setError(null);
      setMethod('CASH');
      setPending(product);
    },
    setMethod,
    cancel: () => {
      setPending(null);
      setError(null);
    },
    confirm,
  };
};
