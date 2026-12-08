import { describe, expect, test, vi } from 'vitest';
import { TicketNotFoundError } from '../../domain/ticket/errors.js';
import type {
  ParticipantTicketQueries,
  TicketSummarySnapshot,
} from '../../domain/ticket/ticket.queries.js';
import { GetParticipantTicketSummaryUseCase } from './get-participant-ticket-summary.usecase.js';

const summary: TicketSummarySnapshot = {
  ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
  code: 'K8P4N2Q7RT',
  eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
  status: 'confirmed',
  checkedIn: false,
  priceCents: 10_000,
  createdAt: '2027-01-10T18:00:00.000Z',
};

describe('GetParticipantTicketSummaryUseCase', () => {
  test('loads a ticket only through the participant ownership boundary', async () => {
    const queries: ParticipantTicketQueries = {
      getByIdForParticipant: vi.fn().mockResolvedValue(summary),
    };
    const useCase = new GetParticipantTicketSummaryUseCase(queries);

    const output = await useCase.execute({
      actorId: '123e4567-e89b-42d3-a456-426614174000',
      ticketId: summary.ticketId,
    });

    expect(queries.getByIdForParticipant).toHaveBeenCalledWith(
      summary.ticketId,
      '123e4567-e89b-42d3-a456-426614174000',
    );
    expect(output).toEqual(summary);
  });

  test('returns a neutral not-found error for another participant', async () => {
    const queries: ParticipantTicketQueries = {
      getByIdForParticipant: vi.fn().mockResolvedValue(null),
    };
    const useCase = new GetParticipantTicketSummaryUseCase(queries);

    await expect(
      useCase.execute({
        actorId: '123e4567-e89b-42d3-a456-426614174000',
        ticketId: summary.ticketId,
      }),
    ).rejects.toThrow(TicketNotFoundError);
  });
});
