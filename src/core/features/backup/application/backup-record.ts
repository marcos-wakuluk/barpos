import type { BackupRecordId } from '../../../shared/kernel/branded-id.js';

export const BackupKind = { MANUAL: 'MANUAL', SCHEDULED: 'SCHEDULED' } as const;
export type BackupKind = (typeof BackupKind)[keyof typeof BackupKind];

export const BackupStatus = { OK: 'OK', FAILED: 'FAILED' } as const;
export type BackupStatus = (typeof BackupStatus)[keyof typeof BackupStatus];

export interface BackupRecord {
  readonly id: BackupRecordId;
  readonly path: string;
  readonly sizeBytes: number;
  readonly kind: BackupKind;
  readonly status: BackupStatus;
  readonly checksum: string | null;
  readonly verifiedAt: Date | null;
  readonly error: string | null;
  readonly createdAt: Date;
}
