import { describe, expect, test } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import {
  InvalidCardError,
  ReservationConflictError,
} from '../../domain/ticket/errors.js';
import {
  TicketInMemoryRepository,
  TicketReservationInMemoryRepository,
} from '../../../tests/_shared/ticket-repository.fake.js';
import { ReserveTicketUseCase } from './reserve-ticket.usecase.js';
import { ApplyGatewayDecisionUseCase } from './apply-gateway-decision.usecase.js';

const unitOfWork: UnitOfWork = {
  run: async (work) => work(),
};

describe('ReserveTicketUseCase', () => {
  test('uses the same atomic boundary for web and partner purchases', async () => {
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      capacity: 2,
      priceCents: 10000,
      tickets,
    });
    const useCase = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );

    const web = await useCase.execute({
      channel: 'web',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      actorId: '123e4567-e89b-42d3-a456-426614174000',
      cardNumber: '4000000000000001',
    });
    const partner = await useCase.execute({
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'Buyer@Example.com',
      cardNumber: '4000000000000002',
    });

    expect(tickets.savedTickets[0]).toMatchObject({
      participantId: '123e4567-e89b-42d3-a456-426614174000',
      buyerEmail: null,
      channel: 'web',
    });
    expect(tickets.savedTickets[1]).toMatchObject({
      participantId: null,
      buyerEmail: 'buyer@example.com',
      channel: 'partner',
    });
    expect(reservations.savedJobs.map((job) => job.cardSuffix)).toEqual([
      '0001',
      '0002',
    ]);
    expect(reservations.savedJobs.map((job) => job.createdAt.toISOString()))
      .toEqual([web.createdAt, partner.createdAt]);
    expect(web).toMatchObject({ status: 'pending', checkedIn: false });
    expect(partner).toMatchObject({ status: 'pending', checkedIn: false });
    expect(web).not.toHaveProperty('cardSuffix');
    expect(partner).not.toHaveProperty('cardSuffix');
  });

  test('rejects an invalid card before calling the reservation boundary', async () => {
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      capacity: 1,
      priceCents: 10000,
      tickets,
    });
    const useCase = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );

    await expect(useCase.execute({
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'buyer@example.com',
      cardNumber: '400000000000001',
    })).rejects.toBeInstanceOf(InvalidCardError);
    expect(tickets.savedTickets).toHaveLength(0);
    expect(reservations.savedJobs).toHaveLength(0);
  });

  test('rejects a counter that is not reconciled with persisted tickets', async () => {
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      capacity: 1,
      occupiedSeats: 1,
      priceCents: 10000,
      tickets,
    });
    const useCase = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );

    await expect(useCase.execute({
      channel: 'partner',
      eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
      buyerEmail: 'buyer@example.com',
      cardNumber: '4000000000000001',
    })).rejects.toBeInstanceOf(ReservationConflictError);
    expect(tickets.savedTickets).toHaveLength(0);
    expect(reservations.savedJobs).toHaveLength(0);
  });

  test('reuses a released seat only once after an in-memory decline', async () => {
    const eventId = '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1';
    const otherEventId = '4f86f8d9-a5ce-5dd0-9f67-5f4c02b0a789';
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId,
      capacity: 1,
      priceCents: 10000,
      tickets,
    });
    const reserve = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );
    const otherReservations = new TicketReservationInMemoryRepository({
      eventId: otherEventId,
      capacity: 1,
      priceCents: 10000,
      tickets,
    });
    const reserveOther = new ReserveTicketUseCase(
      tickets,
      otherReservations,
      unitOfWork,
    );
    const first = await reserve.execute({
      channel: 'partner',
      eventId,
      buyerEmail: 'first@example.com',
      cardNumber: '4000000000000001',
    });
    await reserveOther.execute({
      channel: 'partner',
      eventId: otherEventId,
      buyerEmail: 'other@example.com',
      cardNumber: '4000000000000001',
    });

    const decide = new ApplyGatewayDecisionUseCase(tickets);
    await expect(decide.execute({
      ticketId: first.ticketId,
      decision: 'declined',
      decidedAt: new Date(),
    })).resolves.toEqual({ applied: true });
    await expect(decide.execute({
      ticketId: first.ticketId,
      decision: 'declined',
      decidedAt: new Date(),
    })).resolves.toEqual({ applied: false });
    await expect(reserve.execute({
      channel: 'partner',
      eventId,
      buyerEmail: 'replacement@example.com',
      cardNumber: '4000000000000001',
    })).resolves.toMatchObject({ eventId, status: 'pending' });
  });
});
