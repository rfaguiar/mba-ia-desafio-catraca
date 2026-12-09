import { describe, expect, test } from 'vitest';
import { PartnerTicketInMemoryQueries } from './partner-ticket.in-memory-queries.js';

describe('PartnerTicketInMemoryQueries', () => {
  test('finds a ticket by opaque id and otherwise returns null', async () => {
    const ticket = {
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'confirmed' as const,
      checkedIn: false,
    };
    const queries = new PartnerTicketInMemoryQueries([ticket]);

    await expect(queries.getById(ticket.ticketId)).resolves.toEqual(ticket);
    await expect(queries.getById('missing')).resolves.toBeNull();
  });
});
