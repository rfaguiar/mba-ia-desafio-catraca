import { describe, expect, test, vi } from 'vitest';
import type {
  EventQueries,
  OwnedEventReadModel,
  PublicEventReadModel,
} from '../../domain/event/event.queries.js';
import { ListPublicEventsUseCase } from './list-public-events.usecase.js';

const publishedEvent: PublicEventReadModel = {
  id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
  name: 'Jazz no Porão',
  startsAt: new Date('2026-12-20T21:00:00.000Z'),
  location: 'Rua das Artes, 100',
  capacity: 10,
  occupiedSeats: 3,
  availableSeats: 7,
  priceCents: 10000,
};

describe('ListPublicEventsUseCase', () => {
  test('returns only the public projection with computed availability', async () => {
    const queries = createQueries([publishedEvent]);

    await expect(
      new ListPublicEventsUseCase(queries).execute(),
    ).resolves.toEqual([
      {
        id: publishedEvent.id,
        name: 'Jazz no Porão',
        startsAt: '2026-12-20T21:00:00.000Z',
        location: 'Rua das Artes, 100',
        priceCents: 10000,
        availableSeats: 7,
      },
    ]);
  });
});

function createQueries(events: PublicEventReadModel[]): EventQueries {
  return {
    listOwned: vi.fn(async (): Promise<OwnedEventReadModel[]> => []),
    getOwned: vi.fn(async () => null),
    listPublished: vi.fn(async () => events),
  };
}
