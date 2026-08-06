import { asId, type DeviceId, type SiteId } from '../../../shared/kernel/branded-id.js';
import { FixedClock } from '../../../shared/kernel/clock.js';
import { SequentialIdGenerator } from '../../../shared/kernel/id.js';
import {
  InMemoryAuditRepository,
  InMemoryCashSessionRepository,
  PassthroughUnitOfWork,
} from './cash.doubles.js';

export const SITE = asId<SiteId>('site-1');
export const DEVICE = asId<DeviceId>('device-1');
export const NOW = new Date('2026-07-27T23:00:00Z');

export const buildCashContext = (): {
  cashSessions: InMemoryCashSessionRepository;
  audit: InMemoryAuditRepository;
  clock: FixedClock;
  ids: SequentialIdGenerator;
  unitOfWork: PassthroughUnitOfWork;
  siteId: SiteId;
  deviceId: DeviceId;
  deviceName: string;
  differenceThresholdCents: number;
} => ({
  cashSessions: new InMemoryCashSessionRepository(),
  audit: new InMemoryAuditRepository(),
  clock: new FixedClock(NOW),
  ids: new SequentialIdGenerator('gen'),
  unitOfWork: new PassthroughUnitOfWork(),
  siteId: SITE,
  deviceId: DEVICE,
  deviceName: 'Barra 1',
  differenceThresholdCents: 100000,
});
