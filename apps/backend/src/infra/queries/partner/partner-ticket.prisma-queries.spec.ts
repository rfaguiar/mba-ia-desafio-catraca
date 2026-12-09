import { describe, expect, test, vi } from 'vitest';
import type { TicketDetailQueries } from '../../../domain/ticket/ticket.queries.js';
import { PartnerTicketPrismaQueries } from './partner-ticket.prisma-queries.js';

describe('PartnerTicketPrismaQueries', () => {
  test('adapts F04 tickets without channel or private metadata', async () => {
    const getById = vi.fn().mockResolvedValue({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'pending',
      checkedIn: false,
      priceCents: 10000,
      createdAt: '2026-12-09T20:00:00.000Z',
    });
    const queries: TicketDetailQueries = { getById };

    const output = await new PartnerTicketPrismaQueries(queries).getById(
      '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
    );

    expect(output).toEqual({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'pending',
      checkedIn: false,
    });
  });
});
