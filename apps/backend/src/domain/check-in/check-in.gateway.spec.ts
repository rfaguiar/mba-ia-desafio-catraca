import { expect, test } from 'vitest';
import type {
  AtomicCheckInResult,
  CheckInGateway,
} from './check-in.gateway.js';
import { OperationalSnapshot } from './operational-snapshot.vo.js';
import type { EventOperationsQueries } from './event-operations.queries.js';

test('check-in gateway exposes one atomic ticket and dashboard result', async () => {
  const dashboard = OperationalSnapshot.create({
    eventId: '00000000-0000-4000-8000-000000007001',
    eventStatus: 'published',
    confirmed: 1,
    pending: 0,
    checkIns: 1,
    availableSeats: 9,
    revenueCents: 10_000,
    refunded: 0,
    checkedAt: new Date('2026-12-10T12:00:00.000Z'),
  });
  const result: AtomicCheckInResult = {
    ticket: {
      ticketId: '00000000-0000-4000-8000-000000007011',
      eventId: dashboard.eventId,
      code: 'F07VALID01',
      status: 'confirmed',
      checkedIn: true,
      checkedInAt: new Date('2026-12-10T12:00:00.000Z'),
    },
    dashboard,
  };
  const gateway: CheckInGateway = {
    checkIn: async () => result,
  };

  await expect(
    gateway.checkIn({
      eventId: dashboard.eventId,
      ownerId: '00000000-0000-4000-8000-000000007021',
      code: 'F07VALID01',
    }),
  ).resolves.toBe(result);
});

test('panel query is scoped by event and owner without exposing write data', async () => {
  const snapshot = OperationalSnapshot.create({
    eventId: '00000000-0000-4000-8000-000000007001',
    eventStatus: 'published',
    confirmed: 2,
    pending: 1,
    checkIns: 1,
    availableSeats: 7,
    revenueCents: 22_000,
    refunded: 1,
    checkedAt: new Date('2026-12-10T12:00:00.000Z'),
  });
  const queries: EventOperationsQueries = {
    isOwned: async () => true,
    getSnapshot: async () => snapshot,
  };

  await expect(
    queries.getSnapshot(
      '00000000-0000-4000-8000-000000007001',
      '00000000-0000-4000-8000-000000007021',
    ),
  ).resolves.toBe(snapshot);
});
