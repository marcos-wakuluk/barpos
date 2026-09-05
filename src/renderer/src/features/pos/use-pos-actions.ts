import { useState } from 'react';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { useSalesHistoryStore } from '../../stores/sales-history.store.js';
import {
  addToTicket,
  removeLastLine,
  ticketTotalCents,
  type LastSale,
  type TicketLine,
} from './ticket.js';
import { useBuyNow, type BuyNowState } from './use-buy-now.js';

export type { LastSale };

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

interface OpenSessionState {
  readonly error: string | null;
  readonly saving: boolean;
  readonly run: (openingCents: number) => void;
}

const useOpenSessionAction = (refetchSession: () => void): OpenSessionState => {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const run = (openingCents: number): void => {
    setSaving(true);
    setError(null);
    invoke('cash.session.open', { openingCents })
      .then(() => {
        refetchSession();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo abrir la caja'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return { error, saving, run };
};

export type PaymentMethodChoice = 'CASH' | 'TRANSFER';

interface TicketState {
  readonly lines: TicketLine[];
  readonly addProduct: (product: { id: string; name: string; priceCents: number }) => void;
  readonly undo: () => void;
  readonly payment: {
    readonly opened: boolean;
    readonly method: PaymentMethodChoice;
    readonly error: string | null;
    readonly saving: boolean;
    readonly open: () => void;
    readonly close: () => void;
    readonly setMethod: (method: PaymentMethodChoice) => void;
    readonly confirm: () => void;
  };
}

/**
 * Modo acumular (docs/07, S-05): sumar varios items al ticket antes de
 * cobrar. Se cobra el importe exacto del ticket: no hace falta preguntar con
 * cuanto paga el cliente para confirmar la venta.
 */
const useTicketAndCharge = (onSold: (sale: LastSale) => void): TicketState => {
  const [lines, setLines] = useState<TicketLine[]>([]);
  const [paymentOpened, setPaymentOpened] = useState(false);
  const [method, setMethod] = useState<PaymentMethodChoice>('CASH');
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [charging, setCharging] = useState(false);

  const charge = (): void => {
    setCharging(true);
    setChargeError(null);
    const amountCents = ticketTotalCents(lines);
    const tenderedCents = method === 'CASH' ? amountCents : null;
    invoke('sales.register', {
      lines: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
      payments: [{ method, amountCents, tenderedCents }],
      clientRequestId: crypto.randomUUID(),
    })
      .then((sale) => {
        setLines([]);
        setPaymentOpened(false);
        onSold({
          id: sale.id,
          saleNumber: sale.saleNumber,
          totalCents: sale.totalCents,
          voided: false,
          paymentMethod: sale.payments[0]?.method ?? method,
        });
      })
      .catch((cause: unknown) => {
        setChargeError(describe(cause, 'No se pudo registrar la venta'));
      })
      .finally(() => {
        setCharging(false);
      });
  };

  return {
    lines,
    addProduct: (product) => {
      setLines((current) => addToTicket(current, product));
    },
    undo: () => {
      setLines((current) => removeLastLine(current));
    },
    payment: {
      opened: paymentOpened,
      method,
      error: chargeError,
      saving: charging,
      open: () => {
        setChargeError(null);
        setMethod('CASH');
        setPaymentOpened(true);
      },
      close: () => {
        setPaymentOpened(false);
      },
      setMethod,
      confirm: charge,
    },
  };
};

interface VoidSaleActions {
  readonly target: LastSale | null;
  readonly error: string | null;
  readonly saving: boolean;
  readonly open: (sale: LastSale) => void;
  readonly close: () => void;
  readonly confirm: (reason: string) => void;
}

/** Anular una venta puntual del historial del turno, no solo la ultima. */
const useVoidSaleAction = (markVoided: (saleId: string) => void): VoidSaleActions => {
  const [target, setTarget] = useState<LastSale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const confirm = (reason: string): void => {
    if (target === null) {
      return;
    }
    setSaving(true);
    setError(null);
    invoke('sales.void', { saleId: target.id, reason })
      .then(() => {
        markVoided(target.id);
        setTarget(null);
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo anular la venta'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return {
    target,
    error,
    saving,
    open: (sale) => {
      setError(null);
      setTarget(sale);
    },
    close: () => {
      setTarget(null);
    },
    confirm,
  };
};

interface UsePosActionsResult {
  readonly session: ReturnType<typeof useIpcQuery<'cash.session.current'>>;
  readonly categories: ReturnType<typeof useIpcQuery<'catalog.categories.list'>>;
  readonly products: ReturnType<typeof useIpcQuery<'catalog.products.list'>>;
  readonly selectedCategoryId: string | null;
  readonly setSelectedCategoryId: (id: string | null) => void;
  readonly lines: TicketLine[];
  readonly addProduct: TicketState['addProduct'];
  readonly undo: () => void;
  readonly open: OpenSessionState;
  readonly payment: TicketState['payment'];
  readonly buyNow: BuyNowState;
  readonly sales: readonly LastSale[];
  readonly voidSale: VoidSaleActions;
}

/** Estado y acciones de la pantalla de venta, separado del componente para
 * mantenerlo corto (limite de lineas y complejidad del linter). */
export const usePosActions = (): UsePosActionsResult => {
  const session = useIpcQuery('cash.session.current');
  const categories = useIpcQuery('catalog.categories.list');
  const products = useIpcQuery('catalog.products.list');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  // Historial de ventas del turno, mas reciente primero: la caja necesita ver
  // todo lo que se vendio, no solo la ultima venta, para poder anular
  // cualquiera de ellas. Vive en un store aparte (no en useState) para que
  // sobreviva a navegar a otra pestana y volver.
  const sales = useSalesHistoryStore((s) => s.sales);
  const addSale = useSalesHistoryStore((s) => s.addSale);
  const markVoided = useSalesHistoryStore((s) => s.markVoided);

  const open = useOpenSessionAction(session.refetch);
  const ticket = useTicketAndCharge(addSale);
  const buyNow = useBuyNow(addSale);
  const voidSale = useVoidSaleAction(markVoided);

  return {
    session,
    categories,
    products,
    selectedCategoryId,
    setSelectedCategoryId,
    lines: ticket.lines,
    addProduct: ticket.addProduct,
    undo: ticket.undo,
    open,
    payment: ticket.payment,
    buyNow,
    sales,
    voidSale,
  };
};
