import { describe, expect, test } from 'vitest';
import { EventCancellation } from './event-cancellation.vo.js';

const input = {
  eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
  cancelledAt: new Date('2027-01-10T18:00:00.000Z'),
  refundedCount: 2,
  cancelledCount: 1,
};

describe('EventCancellation', () => {
  test('creates a sanitized terminal snapshot', () => {
    const cancellation = EventCancellation.create(input);

    expect(cancellation.toSnapshot(false)).toEqual({
      ...input,
      status: 'cancelled',
      availableSeats: 0,
      revenueCents: 0,
      idempotent: false,
    });
    expect(cancellation.toSnapshot(true)).toEqual({
      ...input,
      status: 'cancelled',
      availableSeats: 0,
      revenueCents: 0,
      idempotent: true,
    });
  });

  test.each([
    { refundedCount: -1, cancelledCount: 0 },
    { refundedCount: 1.5, cancelledCount: 0 },
    { refundedCount: 0, cancelledCount: 2_147_483_648 },
  ])('rejects invalid transition counts: %o', (counts) => {
    expect(() => EventCancellation.create({ ...input, ...counts })).toThrow();
  });

  test('defensively copies the cancellation instant', () => {
    const cancellation = EventCancellation.create(input);
    const snapshot = cancellation.toSnapshot(false);
    snapshot.cancelledAt.setUTCFullYear(2020);

    expect(cancellation.cancelledAt.getUTCFullYear()).toBe(2027);
  });

  test('restores and compares persisted cancellation values', () => {
    const restored = EventCancellation.restore(input);

    expect(restored.equals(EventCancellation.create(input))).toBe(true);
    expect(
      restored.equals(
        EventCancellation.create({ ...input, cancelledCount: 2 }),
      ),
    ).toBe(false);
  });
});
