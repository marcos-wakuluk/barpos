import { useState } from 'react';
import { IpcCallError } from '@contracts/ipc/error.js';
import type { IpcQueryState } from '../../shared/hooks/useIpcQuery.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import type { MovementFormValues } from './components/MovementFormModal.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

type MovementsQuery = ReturnType<typeof useIpcQuery<'cash.movements.list'>>;

interface MovementActions {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly open: () => void;
  readonly close: () => void;
  readonly submit: (values: MovementFormValues) => void;
}

const useMovementActions = (movements: MovementsQuery): MovementActions => {
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = (values: MovementFormValues): void => {
    setSaving(true);
    setError(null);
    invoke('cash.movements.add', values)
      .then(() => {
        setOpened(false);
        movements.refetch();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo registrar el movimiento'));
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
    submit,
  };
};

interface CloseResult {
  readonly expectedCents: number;
  readonly differenceCents: number;
}

interface CloseActions {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly result: CloseResult | null;
  readonly open: () => void;
  readonly close: () => void;
  readonly confirm: (countedCents: number, note: string | null) => void;
}

const useCloseActions = (session: IpcQueryState<unknown>): CloseActions => {
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<CloseResult | null>(null);

  const confirm = (countedCents: number, note: string | null): void => {
    setSaving(true);
    setError(null);
    invoke('cash.session.close', { countedCents, note })
      .then((closed) => {
        setOpened(false);
        setResult({ expectedCents: closed.expectedCents, differenceCents: closed.differenceCents });
        session.refetch();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo cerrar la caja'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return {
    opened,
    error,
    saving,
    result,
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

interface PeekResult {
  readonly expectedCents: number;
  readonly transferCents: number;
}

interface PeekState {
  readonly peeking: boolean;
  readonly result: PeekResult | null;
  readonly error: string | null;
  readonly run: () => void;
}

const usePeekAction = (): PeekState => {
  const [peeking, setPeeking] = useState(false);
  const [result, setResult] = useState<PeekResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = (): void => {
    setPeeking(true);
    setError(null);
    invoke('cash.session.peek')
      .then((peeked) => {
        setResult({ expectedCents: peeked.expectedCents, transferCents: peeked.transferCents });
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo hacer el corte'));
      })
      .finally(() => {
        setPeeking(false);
      });
  };

  return { peeking, result, error, run };
};

/** Estado y acciones de la pantalla de caja, separado para que el componente
 * se mantenga corto y legible (limite de lineas del linter). */
export const useCashSessionActions = (): {
  session: ReturnType<typeof useIpcQuery<'cash.session.current'>>;
  movements: MovementsQuery;
  movement: MovementActions;
  close: CloseActions;
  peekState: PeekState;
} => {
  const session = useIpcQuery('cash.session.current');
  const movements = useIpcQuery('cash.movements.list');

  return {
    session,
    movements,
    movement: useMovementActions(movements),
    close: useCloseActions(session),
    peekState: usePeekAction(),
  };
};
