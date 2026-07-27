const UNITS: readonly [number, string][] = [
  [86_400_000, 'd'],
  [3_600_000, 'h'],
  [60_000, 'min'],
  [1000, 's'],
];

export const formatDuration = (ms: number): string => {
  for (const [size, label] of UNITS) {
    if (ms >= size) {
      return `${Math.floor(ms / size).toString()} ${label}`;
    }
  }
  return `${Math.max(0, Math.round(ms)).toString()} ms`;
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) {
    return `${bytes.toString()} B`;
  }
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(1)} ${units[index] ?? 'GB'}`;
};

/** Los importes se formatean SIEMPRE desde centavos enteros (ADR-005). */
export const formatMoney = (cents: number, currency = 'ARS'): string =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(cents / 100);

export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'medium' }).format(
    new Date(iso),
  );
