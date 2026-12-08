import { describe, expect, test, vi } from 'vitest';
import type {
  TicketDetailQueries,
  TicketSummarySnapshot,
} from '../../domain/ticket/ticket.queries.js';
import { TicketNotFoundError } from '../../domain/ticket/errors.js';
import { GetTicketSummaryUseCase } from './get-ticket-summary.usecase.js';

const summary: TicketSummarySnapshot = {
  ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
  code: 'K8P4N2Q7RT',
  eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
  status: 'confirmed',
  checkedIn: false,
  priceCents: 10000,
  createdAt: '2026-12-07T13:30:00.000Z',
};

describe('GetTicketSummaryUseCase', () => {
  test('returns the minimal sanitized ticket query result', async () => {
    const queryResult = Object.assign({}, summary, {
      participantId: '123e4567-e89b-42d3-a456-426614174000',
      buyerEmail: 'carga@example.com',
      cardSuffix: '0001',
      jobId: '72f2fb4a-3dd1-4ca1-ae66-83c0e7d2d4f4',
    });
    const queries: TicketDetailQueries = {
      getById: vi.fn().mockResolvedValue(queryResult),
    };
    const useCase = new GetTicketSummaryUseCase(queries);

    const output = await useCase.execute({ ticketId: summary.ticketId });

    expect(queries.getById).toHaveBeenCalledWith(summary.ticketId);
    expect(output).toEqual(summary);
    expect(output).not.toHaveProperty('participantId');
    expect(output).not.toHaveProperty('buyerEmail');
    expect(output).not.toHaveProperty('cardSuffix');
    expect(output).not.toHaveProperty('jobId');
  });

  test('reports an absent ticket with a neutral not-found error', async () => {
    const queries: TicketDetailQueries = {
      getById: vi.fn().mockResolvedValue(null),
    };
    const useCase = new GetTicketSummaryUseCase(queries);

    await expect(
      useCase.execute({
        ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      }),
    ).rejects.toThrow(TicketNotFoundError);
  });
});
