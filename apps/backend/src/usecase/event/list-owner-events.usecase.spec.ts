import { describe, expect, test, vi } from 'vitest';
import type {
  EventQueries,
  OwnedEventReadModel,
} from '../../domain/event/event.queries.js';
import type { ResolveSessionPrincipal } from '../session/resolve-session.dto.js';
import { ListOwnerEventsUseCase } from './list-owner-events.usecase.js';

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

describe('ListOwnerEventsUseCase', () => {
  test('returns only events queried with the trusted organizer id', async () => {
    const queries = createQueries([ownedEvent]);
    const useCase = new ListOwnerEventsUseCase(queries);

    await expect(
      useCase.execute({ principal: organizer }),
    ).resolves.toEqual([
      {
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
      },
    ]);
    expect(queries.listOwned).toHaveBeenCalledWith(organizer.id);
  });

  test('rejects a visitor before querying', async () => {
    const queries = createQueries();

    await expect(
      new ListOwnerEventsUseCase(queries).execute({ principal: null }),
    ).rejects.toMatchObject({ code: 'unauthenticated', status: 401 });
    expect(queries.listOwned).not.toHaveBeenCalled();
  });

  test('rejects a participant before querying', async () => {
    const queries = createQueries();

    await expect(
      new ListOwnerEventsUseCase(queries).execute({
        principal: { ...organizer, role: 'participant' },
      }),
    ).rejects.toMatchObject({ code: 'forbidden', status: 403 });
    expect(queries.listOwned).not.toHaveBeenCalled();
  });
});

function createQueries(
  events: OwnedEventReadModel[] = [],
): EventQueries {
  return {
    listOwned: vi.fn(async () => events),
    getOwned: vi.fn(async () => null),
    listPublished: vi.fn(async () => []),
  };
}
