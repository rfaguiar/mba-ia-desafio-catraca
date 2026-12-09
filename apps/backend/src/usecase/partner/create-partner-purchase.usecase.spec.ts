import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import {
  TicketInMemoryRepository,
  TicketReservationInMemoryRepository,
} from '../../../tests/_shared/ticket-repository.fake.js';
import { ReserveTicketUseCase } from '../ticket/reserve-ticket.usecase.js';
import { CreatePartnerPurchaseUseCase } from './create-partner-purchase.usecase.js';

const unitOfWork: UnitOfWork = {
  run: async (work) => work(),
};

describe('CreatePartnerPurchaseUseCase', () => {
  test('delegates the partner-only context to the shared reservation', async () => {
    const execute = vi.fn().mockResolvedValue({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      status: 'pending',
      checkedIn: false,
      priceCents: 10000,
      createdAt: '2026-12-09T20:00:00.000Z',
    });
    const reserveTicket = { execute } satisfies Pick<
      ReserveTicketUseCase,
      'execute'
    >;

    const output = await new CreatePartnerPurchaseUseCase(reserveTicket).execute({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });

    expect(execute).toHaveBeenCalledWith({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      channel: 'partner',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });
    expect(execute.mock.calls[0]?.[0]).not.toHaveProperty('actorId');
    expect(output).toEqual({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      status: 'pending',
    });
  });

  test('returns only after the shared boundary persists ticket and job', async () => {
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      capacity: 5,
      priceCents: 10000,
      tickets,
    });
    const reserveTicket = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );

    const output = await new CreatePartnerPurchaseUseCase(reserveTicket)
      .execute({
        eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000001',
      });

    expect(tickets.savedTickets).toHaveLength(1);
    expect(tickets.savedTickets[0]).toMatchObject({
      channel: 'partner',
      participantId: null,
      buyerEmail: 'ana@example.com',
    });
    expect(reservations.savedJobs).toHaveLength(1);
    expect(reservations.savedJobs[0]).toMatchObject({
      ticketId: output.ticketId,
      cardSuffix: '0001',
    });
    expect(output).toEqual({
      ticketId: tickets.savedTickets[0]?.id,
      code: tickets.savedTickets[0]?.code,
      status: 'pending',
    });
  });
});
