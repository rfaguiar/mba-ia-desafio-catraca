import { describe, expect, test, vi } from 'vitest';
import type {
  EventQueries,
  OwnedEventReadModel,
} from '../../domain/event/event.queries.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { GetOwnerEventUseCase } from './get-owner-event.usecase.js';

const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};

const ownedEvent: OwnedEventReadModel = {
  id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
  ownerId: organizer.id,
  name: 'Jazz no Porão',
  startsAt: new Date('2026-12-20T21:00:00.000Z'),
  location: 'Rua das Artes, 100',
  capacity: 10,
  occupiedSeats: 3,
  priceCents: 10000,
  status: 'published',
  cancelledAt: null,
  refundedCount: 0,
  createdAt: new Date('2026-12-06T12:00:00.000Z'),
  updatedAt: new Date('2026-12-06T13:00:00.000Z'),
};

describe('GetOwnerEventUseCase', () => {
  test('returns the stable management URL for the owned event', async () => {
    const queries = createQueries(ownedEvent);

    await expect(
      new GetOwnerEventUseCase(queries).execute({
        principal: organizer,
        eventId: ownedEvent.id,
      }),
    ).resolves.toEqual({
      id: ownedEvent.id,
      name: ownedEvent.name,
      startsAt: '2026-12-20T21:00:00.000Z',
      location: ownedEvent.location,
      capacity: 10,
      occupiedSeats: 3,
      availableSeats: 7,
      priceCents: 10000,
      status: 'published',
      cancelledAt: null,
      refundedCount: 0,
      isEditable: true,
      isPublishable: false,
      canSell: true,
      canCheckIn: true,
      managementUrl: `/organizer/events/${ownedEvent.id}`,
    });
    expect(queries.getOwned).toHaveBeenCalledWith(
      ownedEvent.id,
      organizer.id,
    );
  });

  test('returns the same minimal not_found error for foreign and absent ids', async () => {
    const queries = createQueries(null);
    const useCase = new GetOwnerEventUseCase(queries);

    for (const eventId of [
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000099',
    ]) {
      await expect(
        useCase.execute({ principal: organizer, eventId }),
      ).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        details: undefined,
      });
    }
  });

  test('maps a malformed id without querying persistence', async () => {
    const queries = createQueries(null);

    await expect(
      new GetOwnerEventUseCase(queries).execute({
        principal: organizer,
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({
      code: 'not_found',
      status: 404,
      details: undefined,
    });
    expect(queries.getOwned).not.toHaveBeenCalled();
  });

  test('normalizes an uppercase UUID before querying', async () => {
    const queries = createQueries(ownedEvent);

    await new GetOwnerEventUseCase(queries).execute({
      principal: organizer,
      eventId: ownedEvent.id.toUpperCase(),
    });

    expect(queries.getOwned).toHaveBeenCalledWith(
      ownedEvent.id,
      organizer.id,
    );
  });

  test('rejects a visitor before querying', async () => {
    const queries = createQueries(null);

    await expect(
      new GetOwnerEventUseCase(queries).execute({
        principal: null,
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({ code: 'unauthenticated', status: 401 });
    expect(queries.getOwned).not.toHaveBeenCalled();
  });

  test('rejects a participant before querying', async () => {
    const queries = createQueries(null);

    await expect(
      new GetOwnerEventUseCase(queries).execute({
        principal: { ...organizer, role: 'participant' },
        eventId: 'event-inexistente',
      }),
    ).rejects.toMatchObject({ code: 'forbidden', status: 403 });
    expect(queries.getOwned).not.toHaveBeenCalled();
  });
});

function createQueries(
  event: OwnedEventReadModel | null,
): EventQueries {
  return {
    listOwned: vi.fn(async () => []),
    getOwned: vi.fn(async () => event),
    listPublished: vi.fn(async () => []),
  };
}
