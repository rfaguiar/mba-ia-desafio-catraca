import { describe, expect, test } from 'vitest';
import {
  InvalidSaleChannelError,
  InvalidTicketIdentityError,
} from './errors.js';
import { Ticket } from './ticket.entity.js';

const eventId = '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1';
const participantId = '123e4567-e89b-42d3-a456-426614174000';
const now = new Date('2026-12-07T12:30:00.000Z');

describe('Ticket', () => {
  test('creates a pending web ticket with a participant and historical price', () => {
    const ticket = Ticket.create({
      channel: 'web',
      eventId,
      participantId,
      priceCents: 10000,
      now,
    });

    expect(ticket).toMatchObject({
      eventId,
      participantId,
      buyerEmail: null,
      channel: 'web',
      status: 'pending',
      checkedIn: false,
      checkedInAt: null,
      priceCents: 10000,
      createdAt: now,
      updatedAt: now,
    });
    expect(ticket.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(ticket.code).toMatch(/^[A-Z0-9]{10}$/);
  });

  test('creates a partner ticket with normalized contact and no participant', () => {
    const ticket = Ticket.create({
      channel: 'partner',
      eventId,
      buyerEmail: '  CARGA@EXAMPLE.COM ',
      priceCents: 12000,
      now,
    });

    expect(ticket).toMatchObject({
      channel: 'partner',
      participantId: null,
      buyerEmail: 'carga@example.com',
      status: 'pending',
      checkedIn: false,
      priceCents: 12000,
    });
  });

  test.each([
    { channel: 'web' as const, participantId: undefined },
    {
      channel: 'partner' as const,
      participantId,
      buyerEmail: 'carga@example.com',
    },
  ])('rejects invalid identity for $channel', (identity) => {
    expect(() =>
      Ticket.create({
        ...identity,
        eventId,
        priceCents: 10000,
        now,
      }),
    ).toThrow(InvalidTicketIdentityError);
  });

  test('rejects an invalid sale channel', () => {
    expect(() =>
      Ticket.create({
        channel: 'retail',
        eventId,
        priceCents: 10000,
        now,
      }),
    ).toThrow(InvalidSaleChannelError);
  });

  test('restores trusted persisted state without rerunning creation rules', () => {
    const createdAt = new Date('2026-12-01T10:00:00.000Z');
    const checkedInAt = new Date('2026-12-02T10:00:00.000Z');
    const ticket = Ticket.restore({
      id: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId,
      participantId,
      buyerEmail: null,
      channel: 'web',
      status: 'confirmed',
      checkedIn: true,
      checkedInAt,
      priceCents: 10000,
      createdAt,
      updatedAt: checkedInAt,
    });

    expect(ticket).toMatchObject({
      id: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      channel: 'web',
      status: 'confirmed',
      checkedIn: true,
      checkedInAt,
      createdAt,
      updatedAt: checkedInAt,
    });
  });

  test('cancels pending without discarding ticket data', () => {
    const ticket = Ticket.create({
      channel: 'web',
      eventId,
      participantId,
      priceCents: 10000,
      now,
    });
    const cancelledAt = new Date('2026-12-07T13:00:00.000Z');

    expect(ticket.cancel(cancelledAt)).toBe(true);
    expect(ticket.cancel(cancelledAt)).toBe(false);
    expect(ticket).toMatchObject({
      status: 'cancelled',
      checkedIn: false,
      checkedInAt: null,
      priceCents: 10000,
      updatedAt: cancelledAt,
    });
  });

  test('refunds confirmed and preserves checked-in history', () => {
    const checkedInAt = new Date('2026-12-07T11:00:00.000Z');
    const refundedAt = new Date('2026-12-07T13:00:00.000Z');
    const ticket = restoreTicket('confirmed', true, checkedInAt);

    expect(ticket.refund(refundedAt)).toBe(true);
    expect(ticket.refund(refundedAt)).toBe(false);
    expect(ticket).toMatchObject({
      status: 'refunded',
      checkedIn: true,
      checkedInAt,
      updatedAt: refundedAt,
    });
  });

  test.each(['cancelled', 'refunded'])(
    'does not let a gateway decision reopen %s',
    (status) => {
      const ticket = restoreTicket(status, status === 'refunded', now);

      expect(ticket.confirm(new Date('2026-12-07T13:00:00.000Z'))).toBe(
        false,
      );
      expect(ticket.decline(new Date('2026-12-07T13:00:00.000Z'))).toBe(
        false,
      );
      expect(ticket.status).toBe(status);
      expect(ticket.updatedAt).toEqual(now);
    },
  );

  test('cannot be serialized as an entity', () => {
    const ticket = Ticket.create({
      channel: 'web',
      eventId,
      participantId,
      priceCents: 10000,
      now,
    });

    expect(() => JSON.stringify(ticket)).toThrow(
      'Do not serialize Ticket directly. Use an application DTO.',
    );
  });
});

function restoreTicket(
  status: string,
  checkedIn: boolean,
  checkedInAt: Date,
): Ticket {
  return Ticket.restore({
    id: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
    code: 'K8P4N2Q7RT',
    eventId,
    participantId,
    buyerEmail: null,
    channel: 'web',
    status,
    checkedIn,
    checkedInAt: checkedIn ? checkedInAt : null,
    priceCents: 10000,
    createdAt: now,
    updatedAt: now,
  });
}
