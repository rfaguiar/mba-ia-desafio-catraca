import { describe, expect, test, vi } from 'vitest';
import { PartnerTicketNotFoundError } from '../../domain/partner/errors.js';
import type { PartnerTicketQueries } from '../../domain/partner/partner-ticket.queries.js';
import { GetPartnerTicketUseCase } from './get-partner-ticket.usecase.js';

describe('GetPartnerTicketUseCase', () => {
  test.each(['web-ticket', 'partner-ticket'])(
    'reads %s through the shared F04 source and returns five fields',
    async (ticketId) => {
      const getById = vi.fn().mockResolvedValue({
        ticketId,
        code: 'K8P4N2Q7RT',
        eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        status: 'confirmed',
        checkedIn: false,
        channel: ticketId.startsWith('web') ? 'web' : 'partner',
        participantId: 'private',
        buyerEmail: 'private@example.com',
        priceCents: 10000,
        createdAt: '2026-12-09T20:00:00.000Z',
      });
      const queries: PartnerTicketQueries = { getById };

      const output = await new GetPartnerTicketUseCase(queries).execute({
        ticketId,
      });

      expect(getById).toHaveBeenCalledWith(ticketId);
      expect(output).toEqual({
        ticketId,
        code: 'K8P4N2Q7RT',
        eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        status: 'confirmed',
        checkedIn: false,
      });
    },
  );

  test('maps an absent ticket to the public partner error', async () => {
    const queries: PartnerTicketQueries = {
      getById: vi.fn().mockResolvedValue(null),
    };

    await expect(
      new GetPartnerTicketUseCase(queries).execute({
        ticketId: 'missing-ticket-id',
      }),
    ).rejects.toThrow(PartnerTicketNotFoundError);
  });
});
