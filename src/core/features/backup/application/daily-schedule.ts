import { BackupStatus, type BackupRecord } from './backup-record.js';

/** Despues de un intento fallido se espera esto antes de volver a probar. */
const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;

/** La ultima vez que dieron las `hour` en punto (hora local) antes de `now`. */
const lastScheduledTime = (now: Date, hour: number): Date => {
  const slot = new Date(now);
  slot.setHours(hour, 0, 0, 0);
  if (slot.getTime() > now.getTime()) {
    slot.setDate(slot.getDate() - 1);
  }
  return slot;
};

/**
 * Decide si toca el backup diario.
 *
 * No pregunta "son las 7?" sino "hay una copia posterior a las ultimas 7?": la
 * PC de un boliche suele estar apagada a la hora programada, y asi el backup
 * pendiente se hace apenas se vuelve a prender.
 *
 * `records` viene ordenado del mas nuevo al mas viejo.
 */
export const isDailyBackupDue = (
  records: readonly BackupRecord[],
  now: Date,
  hour: number,
): boolean => {
  const slot = lastScheduledTime(now, hour).getTime();
  const covered = records.some(
    (r) => r.status === BackupStatus.OK && r.createdAt.getTime() >= slot,
  );
  if (covered) {
    return false;
  }

  const latest = records[0];
  return (
    latest?.status !== BackupStatus.FAILED ||
    now.getTime() - latest.createdAt.getTime() >= RETRY_AFTER_FAILURE_MS
  );
};
