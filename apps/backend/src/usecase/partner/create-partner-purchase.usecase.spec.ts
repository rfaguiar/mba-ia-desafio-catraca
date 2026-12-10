import { describe, expect, test, vi } from 'vitest';
import type { UnitOfWork } from '../../domain/_shared/unit-of-work.js';
import { PartnerInvalidRequestError } from '../../domain/partner/errors.js';
import {
  EventNotAvailableError,
  InvalidBuyerEmailError,
  InvalidCardError,
  ReservationConflictError,
  SoldOutError,
} from '../../domain/ticket/errors.js';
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

  test.each([
    new InvalidBuyerEmailError(),
    new InvalidCardError(),
  ])('maps F04 purchase shape error %# to invalid_request', async (error) => {
    const execute = vi.fn().mockRejectedValue(error);
    const useCase = new CreatePartnerPurchaseUseCase({ execute });

    await expect(useCase.execute({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      buyerEmail: 'invalid',
      cardNumber: 'invalid',
    })).rejects.toThrow(PartnerInvalidRequestError);
  });

  test.each([
    new EventNotAvailableError(),
    new SoldOutError(),
    new ReservationConflictError(),
  ])('preserves unrelated reservation error %#', async (error) => {
    const execute = vi.fn().mockRejectedValue(error);
    const useCase = new CreatePartnerPurchaseUseCase({ execute });

    await expect(useCase.execute({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    })).rejects.toBe(error);
  });

  test('returns only after the shared boundary persists ticket and job', async () => {
    const tickets = new TicketInMemoryRepository();
    const reservations = new TicketReservationInMemoryRepository({
      eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      capacity: 5,
      priceCents: 10000,
      tickets,
    });
    let releaseTicketSave = (): void => {};
    let releaseJobSave = (): void => {};
    const ticketSaveGate = new Promise<void>((resolve) => {
      releaseTicketSave = resolve;
    });
    const jobSaveGate = new Promise<void>((resolve) => {
      releaseJobSave = resolve;
    });
    const persistTicket = tickets.save.bind(tickets);
    const persistJob = reservations.savePaymentJob.bind(reservations);
    vi.spyOn(tickets, 'save').mockImplementation(async (ticket) => {
      await persistTicket(ticket);
      await ticketSaveGate;
    });
    vi.spyOn(reservations, 'savePaymentJob').mockImplementation(async (job) => {
      await persistJob(job);
      await jobSaveGate;
    });
    const reserveTicket = new ReserveTicketUseCase(
      tickets,
      reservations,
      unitOfWork,
    );

    let completed = false;
    const purchase = new CreatePartnerPurchaseUseCase(reserveTicket)
      .execute({
        eventId: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000001',
      })
      .then((output) => {
        completed = true;
        return output;
      });

    await vi.waitFor(() => expect(tickets.savedTickets).toHaveLength(1));
    expect(completed).toBe(false);
    expect(reservations.savedJobs).toHaveLength(0);
    releaseTicketSave();
    await vi.waitFor(() => expect(reservations.savedJobs).toHaveLength(1));
    expect(completed).toBe(false);
    releaseJobSave();
    const output = await purchase;

    expect(tickets.savedTickets[0]).toMatchObject({
      channel: 'partner',
      participantId: null,
      buyerEmail: 'ana@example.com',
    });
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
