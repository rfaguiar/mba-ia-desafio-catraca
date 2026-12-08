import { describe, expect, test } from 'vitest';
import type { ParticipantTicketSnapshot } from '../../domain/ticket/ticket.queries.js';
import { toOutput } from './list-participant-tickets.dto.js';

describe('list participant tickets DTO', () => {
  test('maps only approved ticket and event fields', () => {
    const snapshot = Object.assign(
      {
        ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
        code: 'K8P4N2Q7RT',
        status: 'confirmed' as const,
        priceCents: 10_000,
        createdAt: '2027-01-10T18:00:00.000Z',
        event: {
          id: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
          name: 'Jazz no Porão',
          startsAt: '2027-01-20T21:00:00.000Z',
          location: 'Rua das Artes, 100',
        },
      } satisfies ParticipantTicketSnapshot,
      {
        participantId: '123e4567-e89b-42d3-a456-426614174000',
        buyerEmail: 'participant-a@catraca.local',
        cardSuffix: '0001',
        jobId: '72f2fb4a-3dd1-4ca1-ae66-83c0e7d2d4f4',
        checkedIn: true,
        event: {
          id: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
          name: 'Jazz no Porão',
          startsAt: '2027-01-20T21:00:00.000Z',
          location: 'Rua das Artes, 100',
          ownerId: '3b7bd5a7-3c2b-4a5d-9a2d-cc3d5e0b0f50',
          occupiedSeats: 8,
        },
      },
    );

    const output = toOutput([snapshot]);

    expect(output).toEqual({
      tickets: [
        {
          ticketId: snapshot.ticketId,
          code: snapshot.code,
          status: snapshot.status,
          priceCents: snapshot.priceCents,
          createdAt: snapshot.createdAt,
          event: {
            id: snapshot.event.id,
            name: snapshot.event.name,
            startsAt: snapshot.event.startsAt,
            location: snapshot.event.location,
          },
        },
      ],
    });
  });
});
