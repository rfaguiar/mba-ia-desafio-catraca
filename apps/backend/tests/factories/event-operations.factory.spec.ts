import { describe, expect, test } from 'vitest';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../prisma/f07-fixtures.js';

describe('F07 event operations fixtures', () => {
  test('materializes every persistent contract prerequisite deterministically', () => {
    expect(f07EventFixtures.map(({ handle }) => handle)).toEqual([
      'operational-event',
      'other-event',
      'cancelled-event',
    ]);
    expect(f07TicketFixtures.map(({ handle }) => handle)).toEqual([
      'ticket-unused-confirmed',
      'ticket-used-confirmed',
      'ticket-pending',
      'ticket-refunded',
      'ticket-declined',
      'ticket-other-event',
      'ticket-cancelled-event',
    ]);
    expect(
      f07TicketFixtures
        .filter(({ eventId }) => eventId === f07EventFixtures[0].id)
        .map(({ status, priceCents, checkedIn }) => ({
          status,
          priceCents,
          checkedIn,
        })),
    ).toEqual([
      { status: 'confirmed', priceCents: 10_000, checkedIn: false },
      { status: 'confirmed', priceCents: 12_000, checkedIn: true },
      { status: 'pending', priceCents: 9_000, checkedIn: false },
      { status: 'refunded', priceCents: 15_000, checkedIn: false },
      { status: 'declined', priceCents: 9_500, checkedIn: false },
    ]);
  });
});
