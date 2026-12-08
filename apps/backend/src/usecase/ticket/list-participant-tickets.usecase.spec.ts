import { describe, expect, test, vi } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type {
  ParticipantTicketSnapshot,
  TicketQueries,
} from '../../domain/ticket/ticket.queries.js';
import { ListParticipantTicketsUseCase } from './list-participant-tickets.usecase.js';

const participant = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Participante A',
  email: 'participant-a@catraca.local',
  role: 'participant' as const,
};

const tickets: ReadonlyArray<ParticipantTicketSnapshot> = [
  {
    ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
    code: 'K8P4N2Q7RT',
    status: 'pending',
    priceCents: 10_000,
    createdAt: '2027-01-10T18:00:00.000Z',
    event: {
      id: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
    },
  },
  {
    ticketId: '2a1eb6ca-4dcf-4f30-a8ab-f1d4cdd3ca29',
    code: 'P2N7K4Q9MT',
    status: 'confirmed',
    priceCents: 9_000,
    createdAt: '2027-01-09T18:00:00.000Z',
    event: {
      id: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
    },
  },
];

function createQueries(
  result: ReadonlyArray<ParticipantTicketSnapshot>,
): TicketQueries {
  return {
    getById: vi.fn(),
    listByParticipant: vi.fn().mockResolvedValue(result),
  };
}

describe('ListParticipantTicketsUseCase', () => {
  test('returns every ticket supplied for the authenticated participant', async () => {
    const queries = createQueries(tickets);
    const useCase = new ListParticipantTicketsUseCase(queries);

    await expect(useCase.execute({ principal: participant })).resolves.toEqual({
      tickets,
    });
    expect(queries.listByParticipant).toHaveBeenCalledWith(participant.id);
  });

  test('never accepts another participant identity from the caller', async () => {
    const queries = createQueries([]);
    const useCase = new ListParticipantTicketsUseCase(queries);

    await useCase.execute(
      Object.assign({ principal: participant }, { participantId: 'foreign-id' }),
    );

    expect(queries.listByParticipant).toHaveBeenCalledWith(participant.id);
    expect(queries.listByParticipant).not.toHaveBeenCalledWith('foreign-id');
  });

  test('rejects a missing session as unauthenticated', async () => {
    const queries = createQueries([]);
    const useCase = new ListParticipantTicketsUseCase(queries);

    await expect(useCase.execute({ principal: null })).rejects.toThrow(
      UnauthenticatedError,
    );
    expect(queries.listByParticipant).not.toHaveBeenCalled();
  });

  test('rejects an organizer role as forbidden', async () => {
    const queries = createQueries([]);
    const useCase = new ListParticipantTicketsUseCase(queries);

    await expect(
      useCase.execute({
        principal: {
          ...participant,
          role: 'organizer',
        },
      }),
    ).rejects.toThrow(ForbiddenError);
    expect(queries.listByParticipant).not.toHaveBeenCalled();
  });
});
