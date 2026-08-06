import { useState } from 'react';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { addToTicket, removeLastLine, ticketTotalCents, type TicketLine } from './ticket.js';

export interface LastSale {
  readonly id: string;
  readonly saleNumber: number;
  readonly totalCents: number;
  readonly voided: boolean;
}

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

interface TicketState {
  readonly lines: TicketLine[];
  readonly addProduct: (product: { id: string; name: string; priceCents: number }) => void;
  readonly undo: () => void;
  readonly payment: {
    readonly opened: boolean;
    readonly error: string | null;
    readonly saving: boolean;
    readonly open: () => void;
    readonly close: () => void;
    readonly confirm: (tenderedCents: number) => void;
  };
  readonly lastSale: LastSale | null;
}

const useTicketAndCharge = (): TicketState => {
  const [lines, setLines] = useState<TicketLine[]>([]);
  const [paymentOpened, setPaymentOpened] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [charging, setCharging] = useState(false);
  const [lastSale, setLastSale] = useState<LastSale | null>(null);

  const charge = (tenderedCents: number): void => {
    setCharging(true);
    setChargeError(null);
    invoke('sales.register', {
      lines: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
      payments: [{ method: 'CASH', amountCents: ticketTotalCents(lines), tenderedCents }],
      clientRequestId: crypto.randomUUID(),
    })
      .then((sale) => {
        setLines([]);
        setPaymentOpened(false);
        setLastSale({
          id: sale.id,
          saleNumber: sale.saleNumber,
          totalCents: sale.totalCents,
          voided: false,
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
      error: chargeError,
      saving: charging,
      open: () => {
        setChargeError(null);
        setPaymentOpened(true);
      },
      close: () => {
        setPaymentOpened(false);
      },
      confirm: charge,
    },
    lastSale,
  };
};

interface VoidSaleActions {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly open: () => void;
  readonly close: () => void;
  readonly confirm: (reason: string) => void;
}

const useVoidSaleAction = (lastSale: LastSale | null, markVoided: () => void): VoidSaleActions => {
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const confirm = (reason: string): void => {
    if (lastSale === null) {
      return;
    }
    setSaving(true);
    setError(null);
    invoke('sales.void', { saleId: lastSale.id, reason })
      .then(() => {
        setOpened(false);
        markVoided();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo anular la venta'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return {
    opened,
    error,
    saving,
    open: () => {
      setError(null);
      setOpened(true);
    },
    close: () => {
      setOpened(false);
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
  readonly lastSale: LastSale | null;
  readonly voidSale: VoidSaleActions;
}

/** Estado y acciones de la pantalla de venta, separado del componente para
 * mantenerlo corto (limite de lineas y complejidad del linter). */
export const usePosActions = (): UsePosActionsResult => {
  const session = useIpcQuery('cash.session.current');
  const categories = useIpcQuery('catalog.categories.list');
  const products = useIpcQuery('catalog.products.list');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const open = useOpenSessionAction(session.refetch);
  const ticket = useTicketAndCharge();
  const [voidedIds, setVoidedIds] = useState<ReadonlySet<string>>(new Set());
  const lastSale =
    ticket.lastSale === null
      ? null
      : { ...ticket.lastSale, voided: voidedIds.has(ticket.lastSale.id) };
  const voidSale = useVoidSaleAction(lastSale, () => {
    if (ticket.lastSale !== null) {
      setVoidedIds((current) => new Set(current).add(ticket.lastSale?.id ?? ''));
    }
  });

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
    lastSale,
    voidSale,
  };
};
