import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { NoopLogger } from '../../../shared/kernel/logger.js';
import { ok } from '../../../shared/kernel/result.js';
import { InMemoryBackupRepository, buildBackupRecord } from '../testing/backup.doubles.js';
import { AutomaticBackups, type AutomaticBackupSettings } from './automatic-backups.js';
import type { BackupRecord } from './backup-record.js';
import { isDailyBackupDue } from './daily-schedule.js';
import { PruneBackupsUseCase } from './prune-backups.usecase.js';

// Fechas en hora local a proposito: el horario programado es el del local.
const NOW = new Date(2026, 10, 28, 22, 0);
const TODAY_AT_8 = new Date(2026, 10, 28, 8, 0);
const YESTERDAY = new Date(2026, 10, 27, 23, 0);

const SETTINGS: AutomaticBackupSettings = {
  onCashClose: true,
  daily: true,
  dailyAtHour: 7,
  retention: { dailyDays: 7, weeklyWeeks: 4, monthlyMonths: 12 },
};

interface Setup {
  readonly settings?: Partial<AutomaticBackupSettings>;
  readonly outcome?: 'OK' | 'FAILED' | 'THROWS';
  readonly existing?: readonly BackupRecord[];
}

interface Harness {
  readonly automatic: AutomaticBackups;
  readonly backups: InMemoryBackupRepository;
  readonly created: readonly BackupRecord[];
}

const setup = async ({ settings, outcome = 'OK', existing = [] }: Setup = {}): Promise<Harness> => {
  const backups = new InMemoryBackupRepository();
  for (const record of existing) {
    await backups.append(record);
  }
  const created: BackupRecord[] = [];
  const automatic = new AutomaticBackups({
    create: {
      execute: async (input) => {
        if (outcome === 'THROWS') {
          throw new Error('disco lleno');
        }
        const record = buildBackupRecord({
          id: `auto-${created.length}`,
          path: '/inexistente/auto.db',
          kind: input.kind ?? 'MANUAL',
          status: outcome,
          createdAt: NOW,
        });
        created.push(record);
        await backups.append(record);
        return ok(record);
      },
    },
    prune: new PruneBackupsUseCase(backups),
    backups,
    settings: () => ({ ...SETTINGS, ...settings }),
    clock: new FixedClock(NOW),
    logger: new NoopLogger(),
  });
  return { automatic, backups, created };
};

const expiredRecord = buildBackupRecord({
  id: 'viejo',
  path: '/inexistente/viejo.db',
  createdAt: new Date(2024, 0, 1),
});

describe('isDailyBackupDue', () => {
  it('toca cuando no hay ninguna copia', () => {
    expect(isDailyBackupDue([], NOW, 7)).toBe(true);
  });

  it('toca si la ultima copia es anterior al horario de hoy', () => {
    expect(isDailyBackupDue([buildBackupRecord({ createdAt: YESTERDAY })], NOW, 7)).toBe(true);
  });

  it('no toca si ya hay una copia posterior al horario', () => {
    expect(isDailyBackupDue([buildBackupRecord({ createdAt: TODAY_AT_8 })], NOW, 7)).toBe(false);
  });

  it('antes del horario de hoy, se compara contra el de ayer', () => {
    const earlyMorning = new Date(2026, 10, 28, 3, 0);
    const records = [buildBackupRecord({ createdAt: YESTERDAY })];
    expect(isDailyBackupDue(records, earlyMorning, 7)).toBe(false);
  });

  it('tras un fallo espera una hora antes de reintentar', () => {
    const failedAt = (minutesAgo: number): BackupRecord[] => [
      buildBackupRecord({
        status: 'FAILED',
        createdAt: new Date(NOW.getTime() - minutesAgo * 60_000),
      }),
    ];
    expect(isDailyBackupDue(failedAt(10), NOW, 7)).toBe(false);
    expect(isDailyBackupDue(failedAt(61), NOW, 7)).toBe(true);
  });
});

describe('AutomaticBackups', () => {
  it('al cerrar la caja crea una copia programada y aplica la retencion', async () => {
    const { automatic, backups, created } = await setup({ existing: [expiredRecord] });

    await automatic.onCashClose();

    expect(created[0]?.kind).toBe('SCHEDULED');
    expect([...backups.items.keys()]).toEqual(['auto-0']);
  });

  it('respeta la configuracion que lo desactiva', async () => {
    const { automatic, created } = await setup({
      settings: { onCashClose: false, daily: false },
    });

    await automatic.onCashClose();
    await automatic.runDailyIfDue();

    expect(created).toHaveLength(0);
  });

  it('si la copia no se verifica, no borra las anteriores', async () => {
    const { automatic, backups } = await setup({ outcome: 'FAILED', existing: [expiredRecord] });

    await automatic.onCashClose();

    expect(backups.items.has('viejo')).toBe(true);
  });

  it('un error no se propaga ni traba las corridas siguientes', async () => {
    const { automatic } = await setup({ outcome: 'THROWS' });

    await expect(automatic.onCashClose()).resolves.toBeUndefined();
    await expect(automatic.runDailyIfDue()).resolves.toBeUndefined();
  });

  it('dos disparos del diario a la vez hacen una sola copia', async () => {
    const { automatic, created } = await setup();

    await Promise.all([automatic.runDailyIfDue(), automatic.runDailyIfDue()]);

    expect(created).toHaveLength(1);
  });
});
