import { describe, expect, test } from 'vitest';
import { Ticket } from '../../domain/ticket/ticket.entity.js';
import {
  type ReserveTicketInput,
  toReserveTicketOutput,
} from './reserve-ticket.dto.js';

describe('toReserveTicketOutput', () => {
  test('produces the sanitized pending purchase response', () => {
    const input = {
      channel: 'web',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      actorId: '123e4567-e89b-42d3-a456-426614174000',
      cardNumber: '4000000000000001',
    } satisfies ReserveTicketInput;
    const ticket = Ticket.create({
      channel: input.channel,
      eventId: input.eventId,
      participantId: input.actorId,
      priceCents: 10000,
      now: new Date('2026-12-07T13:30:00.000Z'),
    });

    const output = toReserveTicketOutput(ticket);

    expect(output).toEqual({
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: 'pending',
      checkedIn: false,
      priceCents: 10000,
      createdAt: '2026-12-07T13:30:00.000Z',
    });
    expect(output).not.toHaveProperty('participantId');
    expect(output).not.toHaveProperty('buyerEmail');
    expect(output).not.toHaveProperty('cardNumber');
    expect(output).not.toHaveProperty('cardSuffix');
    expect(() => JSON.stringify(output)).not.toThrow();
  });
});
