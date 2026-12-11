import { describe, expect, test } from 'vitest';
import {
  InvalidOperationalSnapshotError,
  OperationalSnapshot,
} from './operational-snapshot.vo.js';

const input = {
  eventId: '00000000-0000-4000-8000-000000007001',
  eventStatus: 'published' as const,
  confirmed: 2,
  pending: 1,
  checkIns: 1,
  availableSeats: 7,
  revenueCents: 22_000,
  refunded: 1,
  checkedAt: new Date('2026-12-10T12:00:00.000Z'),
};

describe('operational snapshot', () => {
  test('preserves independently sourced categories and historical cents', () => {
    const snapshot = OperationalSnapshot.create(input);

    expect(snapshot).toMatchObject({
      confirmed: 2,
      pending: 1,
      checkIns: 1,
      availableSeats: 7,
      revenueCents: 22_000,
      refunded: 1,
    });
  });

  test.each([
    { ...input, pending: -1 },
    { ...input, revenueCents: 1.5 },
    {
      ...input,
      revenueCents: BigInt(Number.MAX_SAFE_INTEGER) + 1n,
    },
    { ...input, checkIns: 3 },
    { ...input, eventStatus: 'cancelled' as const, availableSeats: 1 },
    { ...input, checkedAt: new Date('invalid') },
  ])('rejects incoherent counter state', (invalid) => {
    expect(() => OperationalSnapshot.create(invalid)).toThrow(
      InvalidOperationalSnapshotError,
    );
  });

  test('returns a defensive copy of the timestamp', () => {
    const snapshot = OperationalSnapshot.create(input);
    const checkedAt = snapshot.checkedAt;
    checkedAt.setUTCFullYear(2030);

    expect(snapshot.checkedAt.toISOString()).toBe(
      '2026-12-10T12:00:00.000Z',
    );
  });
});
