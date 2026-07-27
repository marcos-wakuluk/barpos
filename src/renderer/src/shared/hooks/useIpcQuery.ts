import { useCallback, useEffect, useState } from 'react';
import type { IpcChannel, IpcInput, IpcOutput } from '@contracts/ipc/contract.js';
import { invoke } from '../lib/ipc.js';

/** Canales de consulta: los que no reciben argumentos. */
export type QueryChannel = {
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- ver ipc.ts
  [C in IpcChannel]: IpcInput<C> extends void ? C : never;
}[IpcChannel];

interface QueryState<T> {
  readonly data: T | null;
  readonly error: Error | null;
  readonly loading: boolean;
}

export interface IpcQueryState<T> extends QueryState<T> {
  readonly refetch: () => void;
}

/**
 * Lectura puntual por IPC con estados de carga y error.
 *
 * No se usa TanStack Query a proposito (ADR-009): no hay servidor remoto que
 * cachear, el "backend" esta a un milisegundo y notifica cambios por push.
 *
 * El estado de carga se marca en el manejador de `refetch`, nunca dentro del
 * efecto: llamar a setState de forma sincronica en el cuerpo de un efecto
 * dispara renders en cascada.
 */
export const useIpcQuery = <C extends QueryChannel>(channel: C): IpcQueryState<IpcOutput<C>> => {
  const [state, setState] = useState<QueryState<IpcOutput<C>>>({
    data: null,
    error: null,
    loading: true,
  });
  const [nonce, setNonce] = useState(0);

  const refetch = useCallback(() => {
    setState((previous) => ({ ...previous, loading: true }));
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    // El tipo condicional de `invoke` no se puede resolver con C generico:
    // la restriccion QueryChannel ya garantiza que este canal no lleva argumentos.
    const call = invoke as unknown as (c: C) => Promise<IpcOutput<C>>;

    call(channel)
      .then((data) => {
        if (!cancelled) {
          setState({ data, error: null, loading: false });
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setState({
            data: null,
            error: cause instanceof Error ? cause : new Error(String(cause)),
            loading: false,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [channel, nonce]);

  return { ...state, refetch };
};
