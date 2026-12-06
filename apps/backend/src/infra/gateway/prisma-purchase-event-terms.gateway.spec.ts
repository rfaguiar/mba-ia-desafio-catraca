import { describe, expect, test, vi } from 'vitest';
import type { EventQueries } from '../../domain/event/event.queries.js';
import { PrismaPurchaseEventTermsGateway } from './prisma-purchase-event-terms.gateway.js';

describe('PrismaPurchaseEventTermsGateway', () => {
  test('projects immutable purchase terms without the owner', async () => {
    const queries = createQueries();
    const terms = await new PrismaPurchaseEventTermsGateway(
      queries,
    ).findPublished('event-id');

    expect(terms).toEqual({
      eventId: 'event-id',
      status: 'published' as const,
      capacity: 10,
      occupiedSeats: 3,
      availableSeats: 7,
      priceCents: 10000,
    });
    expect(terms).not.toHaveProperty('ownerId');
    expect(Object.isFrozen(terms)).toBe(true);
  });

  test('returns null when the published event is unavailable', async () => {
    const queries = createQueries();
    vi.mocked(queries.getPublished).mockResolvedValueOnce(null);

    await expect(
      new PrismaPurchaseEventTermsGateway(queries).findPublished('missing'),
    ).resolves.toBeNull();
  });
});

function createQueries(): EventQueries & {
  getPublished: ReturnType<typeof vi.fn>;
} {
  return {
    listOwned: vi.fn(async () => []),
    getOwned: vi.fn(async () => null),
    getPublished: vi.fn(async () => ({
      id: 'event-id',
      ownerId: 'organizer-id',
      name: 'Evento',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      location: 'Local',
      capacity: 10,
      occupiedSeats: 3,
      priceCents: 10000,
      status: 'published' as const,
      createdAt: new Date('2026-12-06T12:00:00.000Z'),
      updatedAt: new Date('2026-12-06T12:30:00.000Z'),
    })),
  };
}
