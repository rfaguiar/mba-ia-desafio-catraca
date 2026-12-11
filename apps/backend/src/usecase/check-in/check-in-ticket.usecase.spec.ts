import { describe, expect, test, vi } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../domain/_shared/errors.js';
import type { CheckInGateway } from '../../domain/check-in/check-in.gateway.js';
import type { EventOperationsQueries } from '../../domain/check-in/event-operations.queries.js';
import { OperationalSnapshot } from '../../domain/check-in/operational-snapshot.vo.js';
import { EventNotFoundError } from '../../domain/event/errors.js';
import {
  EventCancelledForCheckInError,
  TicketAlreadyUsedError,
  TicketInvalidForEventError,
  TicketNotConfirmedError,
} from '../../domain/check-in/errors.js';
import { CheckInTicketUseCase } from './check-in-ticket.usecase.js';

const eventId = '00000000-0000-4000-8000-000000007001';
const organizer = {
  id: '00000000-0000-4000-8000-000000007100',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer' as const,
};

describe('check-in authorization', () => {
  test('refuses unauthenticated and participant actors before gateway access', async () => {
    const gateway = vi.fn<CheckInGateway['checkIn']>();
    const useCase = createUseCase(true, gateway);

    await expect(
      useCase.execute({ principal: null, eventId, code: 'F07UNUSED1' }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      useCase.execute({
        principal: { ...organizer, role: 'participant' },
        eventId,
        code: 'F07UNUSED1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(gateway).not.toHaveBeenCalled();
  });

  test('does not process a code for a foreign or missing event', async () => {
    const gateway = vi.fn<CheckInGateway['checkIn']>();
    const useCase = createUseCase(false, gateway);

    await expect(
      useCase.execute({
        principal: organizer,
        eventId,
        code: 'F07UNUSED1',
      }),
    ).rejects.toBeInstanceOf(EventNotFoundError);
    expect(gateway).not.toHaveBeenCalled();
  });

  test('uses the trusted actor id and exposes only the public DTO', async () => {
    const checkedInAt = new Date('2026-12-10T12:00:00.000Z');
    const gateway = vi.fn<CheckInGateway['checkIn']>().mockResolvedValue({
      ticket: {
        ticketId: '00000000-0000-4000-8000-000000007011',
        eventId,
        code: 'F07UNUSED1',
        status: 'confirmed',
        checkedIn: true,
        checkedInAt,
        buyerEmail: 'must-not-leak@fixture.local',
      } as Awaited<
        ReturnType<CheckInGateway['checkIn']>
      >['ticket'] & { buyerEmail: string },
      dashboard: OperationalSnapshot.create({
        eventId,
        eventStatus: 'published',
        confirmed: 2,
        pending: 1,
        checkIns: 2,
        availableSeats: 7,
        revenueCents: 22_000,
        refunded: 1,
        checkedAt: checkedInAt,
      }),
    });
    const useCase = createUseCase(true, gateway);

    const output = await useCase.execute({
      principal: organizer,
      eventId,
      code: 'F07UNUSED1',
    });
    expect(output).toEqual({
      message: 'Entrada liberada',
      ticket: {
        ticketId: '00000000-0000-4000-8000-000000007011',
        eventId,
        code: 'F07UNUSED1',
        status: 'confirmed',
        checkedIn: true,
        checkedInAt: '2026-12-10T12:00:00.000Z',
      },
      dashboard: {
        eventId,
        eventStatus: 'published',
        confirmed: 2,
        pending: 1,
        checkIns: 2,
        availableSeats: 7,
        revenueCents: 22_000,
        refunded: 1,
        checkedAt: '2026-12-10T12:00:00.000Z',
      },
    });
    expect(gateway).toHaveBeenCalledWith({
      eventId,
      ownerId: organizer.id,
      code: 'F07UNUSED1',
    });
    expect(gateway).toHaveBeenCalledTimes(1);
    expect(output).not.toHaveProperty('ticket.buyerEmail');
  });

  test.each([
    TicketInvalidForEventError,
    EventCancelledForCheckInError,
    TicketNotConfirmedError,
    TicketAlreadyUsedError,
  ])('preserves the atomic decision error %s', async (ErrorType) => {
    const error = new ErrorType();
    const gateway = vi
      .fn<CheckInGateway['checkIn']>()
      .mockRejectedValue(error);
    const useCase = createUseCase(true, gateway);

    await expect(
      useCase.execute({
        principal: organizer,
        eventId,
        code: 'F07DECISION',
      }),
    ).rejects.toBe(error);
    expect(gateway).toHaveBeenCalledTimes(1);
  });
});

function createUseCase(
  owned: boolean,
  gateway: CheckInGateway['checkIn'],
): CheckInTicketUseCase {
  const queries: EventOperationsQueries = {
    isOwned: async () => owned,
    getSnapshot: async () => null,
  };
  return new CheckInTicketUseCase(queries, { checkIn: gateway });
}
