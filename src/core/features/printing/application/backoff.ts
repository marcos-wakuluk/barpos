/**
 * Backoff exponencial por cantidad de intentos ya hechos: 2s, 4s, 8s, 16s,
 * tope en 60s. No hay columna dedicada a "proximo intento" (docs/03): se
 * deriva de `createdAt` y `attempts`, que alcanza para una cola que se
 * procesa cada pocos segundos.
 */
export const backoffMs = (attempts: number, baseMs = 2000, capMs = 60_000): number =>
  Math.min(capMs, baseMs * 2 ** Math.max(0, attempts - 1));

export const isDueForRetry = (input: { attempts: number; createdAt: Date; now: Date }): boolean => {
  if (input.attempts === 0) {
    return true;
  }
  const elapsed = input.now.getTime() - input.createdAt.getTime();
  return elapsed >= backoffMs(input.attempts);
};
