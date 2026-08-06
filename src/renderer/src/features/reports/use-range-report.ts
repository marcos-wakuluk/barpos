import { useState } from 'react';
import { IpcCallError } from '@contracts/ipc/error.js';
import { endOfDayInputValue, parseDateInput, todayInputValue } from './date-input.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

const daysAgoInputValue = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
};

/** Estado comun a los reportes por rango: dos fechas y una consulta bajo demanda. */
export const useRangeReport = <T>(
  fetch: (range: { from: string; to: string }) => Promise<T>,
  initialDays = 7,
): {
  from: string;
  to: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
  data: T | null;
  error: string | null;
  loading: boolean;
  run: () => void;
} => {
  const [from, setFrom] = useState(daysAgoInputValue(initialDays));
  const [to, setTo] = useState(todayInputValue());
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = (): void => {
    setLoading(true);
    setError(null);
    fetch({
      from: parseDateInput(from).toISOString(),
      to: endOfDayInputValue(to).toISOString(),
    })
      .then(setData)
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo cargar el reporte'));
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return { from, setFrom, to, setTo, data, error, loading, run };
};
