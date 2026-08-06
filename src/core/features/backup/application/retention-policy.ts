import type { BackupRecord } from './backup-record.js';

/** Retencion GFS (grandfather-father-son): diaria, semanal, mensual (docs/07, X-02). */
export interface RetentionPolicy {
  readonly dailyDays: number;
  readonly weeklyWeeks: number;
  readonly monthlyMonths: number;
}

export const DEFAULT_RETENTION: RetentionPolicy = {
  dailyDays: 7,
  weeklyWeeks: 4,
  monthlyMonths: 6,
};

const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (d: Date): string => d.toISOString().slice(0, 10);

/** Semana ISO simplificada: alcanza para agrupar, no hace falta el estandar exacto. */
const weekKey = (d: Date): string => {
  const copy = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayOfWeek = (copy.getUTCDay() + 6) % 7;
  copy.setUTCDate(copy.getUTCDate() - dayOfWeek);
  return copy.toISOString().slice(0, 10);
};

const monthKey = (d: Date): string => d.toISOString().slice(0, 7);

/** Conserva el mas reciente de cada grupo (por dia/semana/mes); marca el resto para borrar. */
const keepNewestPerGroup = (
  records: readonly BackupRecord[],
  keyOf: (d: Date) => string,
): { keep: readonly BackupRecord[]; drop: readonly BackupRecord[] } => {
  const seen = new Set<string>();
  const keep: BackupRecord[] = [];
  const drop: BackupRecord[] = [];

  // Se asume `records` ordenado por fecha descendente: el primero de cada grupo es el mas nuevo.
  for (const record of records) {
    const key = keyOf(record.createdAt);
    if (seen.has(key)) {
      drop.push(record);
    } else {
      seen.add(key);
      keep.push(record);
    }
  }
  return { keep, drop };
};

/**
 * Determina que backups borrar segun la politica GFS.
 *
 * Pura a proposito: la logica de retencion es la parte que hay que poder
 * verificar sin tocar el disco. `PruneBackupsUseCase` es el unico que ejecuta
 * el borrado real.
 */
export const selectBackupsToPrune = (
  records: readonly BackupRecord[],
  policy: RetentionPolicy,
  now: Date,
): readonly BackupRecord[] => {
  const ok = [...records]
    .filter((r) => r.status === 'OK')
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const failed = records.filter((r) => r.status === 'FAILED');

  const dailyCutoff = now.getTime() - policy.dailyDays * DAY_MS;
  const weeklyCutoff = dailyCutoff - policy.weeklyWeeks * 7 * DAY_MS;
  const monthlyCutoff = weeklyCutoff - policy.monthlyMonths * 30 * DAY_MS;

  const dailyZone = ok.filter((r) => r.createdAt.getTime() >= dailyCutoff);
  const weeklyZone = ok.filter(
    (r) => r.createdAt.getTime() >= weeklyCutoff && r.createdAt.getTime() < dailyCutoff,
  );
  const monthlyZone = ok.filter(
    (r) => r.createdAt.getTime() >= monthlyCutoff && r.createdAt.getTime() < weeklyCutoff,
  );
  const expired = ok.filter((r) => r.createdAt.getTime() < monthlyCutoff);

  const daily = keepNewestPerGroup(dailyZone, dayKey);
  const weekly = keepNewestPerGroup(weeklyZone, weekKey);
  const monthly = keepNewestPerGroup(monthlyZone, monthKey);

  // Los backups fallidos no sirven para restaurar: se conservan un dia por si
  // hace falta diagnosticar, y despues no tiene sentido ocupar disco con ellos.
  const expiredFailed = failed.filter((r) => r.createdAt.getTime() < dailyCutoff);

  return [...daily.drop, ...weekly.drop, ...monthly.drop, ...expired, ...expiredFailed];
};
