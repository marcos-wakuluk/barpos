import { describe, expect, it } from 'vitest';
import { buildBackupRecord } from '../testing/backup.doubles.js';
import { DEFAULT_RETENTION, selectBackupsToPrune } from './retention-policy.js';

const NOW = new Date('2026-08-01T12:00:00Z');
const daysAgo = (n: number): Date => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

describe('selectBackupsToPrune', () => {
  it('conserva todos los backups diarios dentro de la ventana', () => {
    const records = [0, 1, 2, 3].map((n) =>
      buildBackupRecord({ id: `d${n}`, createdAt: daysAgo(n) }),
    );
    const toPrune = selectBackupsToPrune(records, DEFAULT_RETENTION, NOW);
    expect(toPrune).toHaveLength(0);
  });

  it('en la zona diaria conserva uno por dia, aunque haya varios el mismo dia', () => {
    const sameDay = new Date('2026-07-30T08:00:00Z');
    const sameDayLater = new Date('2026-07-30T20:00:00Z');
    const records = [
      buildBackupRecord({ id: 'morning', createdAt: sameDay }),
      buildBackupRecord({ id: 'evening', createdAt: sameDayLater }),
    ];

    const toPrune = selectBackupsToPrune(records, DEFAULT_RETENTION, NOW);
    expect(toPrune.map((r) => r.id)).toEqual(['morning']);
  });

  it('en la zona semanal conserva uno por semana', () => {
    // dailyDays=7: cae en zona semanal a partir de mas de 7 dias.
    const records = [8, 9, 10].map((n) =>
      buildBackupRecord({ id: `w${n}`, createdAt: daysAgo(n) }),
    );
    const toPrune = selectBackupsToPrune(records, DEFAULT_RETENTION, NOW);
    // Los tres caen en la misma semana ISO: se conserva solo el mas nuevo (dia 8).
    expect(toPrune.map((r) => r.id).sort()).toEqual(['w10', 'w9']);
  });

  it('borra lo que quedo mas alla de la ventana mensual', () => {
    // daily 7 + weekly 4*7=28 + monthly 6*30=180 => cutoff ~215 dias
    const veryOld = buildBackupRecord({ id: 'ancient', createdAt: daysAgo(400) });
    const recent = buildBackupRecord({ id: 'recent', createdAt: daysAgo(1) });

    const toPrune = selectBackupsToPrune([veryOld, recent], DEFAULT_RETENTION, NOW);
    expect(toPrune.map((r) => r.id)).toEqual(['ancient']);
  });

  it('borra backups fallidos mas viejos que la ventana diaria, pero conserva los recientes', () => {
    const oldFailed = buildBackupRecord({
      id: 'old-failed',
      status: 'FAILED',
      createdAt: daysAgo(10),
    });
    const recentFailed = buildBackupRecord({
      id: 'recent-failed',
      status: 'FAILED',
      createdAt: daysAgo(1),
    });

    const toPrune = selectBackupsToPrune([oldFailed, recentFailed], DEFAULT_RETENTION, NOW);
    expect(toPrune.map((r) => r.id)).toEqual(['old-failed']);
  });
});
