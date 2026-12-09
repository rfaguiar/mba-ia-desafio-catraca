import { describe, expect, test, vi } from 'vitest';
import type { PartnerEventQueries } from '../../domain/partner/partner-event.queries.js';
import { ListPartnerEventsUseCase } from './list-partner-events.usecase.js';

describe('ListPartnerEventsUseCase', () => {
  test('returns the exact partner projection and preserves current availability', async () => {
    const listPublished = vi.fn(async () => [
      {
        id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        name: 'Jazz no Porão',
        startsAt: '2026-12-20T21:00:00.000Z',
        priceCents: 10000,
        availableSeats: 8,
        location: 'internal',
        capacity: 10,
        occupiedSeats: 2,
        status: 'published',
      },
    ]);
    const queries: PartnerEventQueries = { listPublished };

    const output = await new ListPartnerEventsUseCase(queries).execute();

    expect(listPublished).toHaveBeenCalledOnce();
    expect(output).toEqual([
      {
        id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
        name: 'Jazz no Porão',
        startsAt: '2026-12-20T21:00:00.000Z',
        priceCents: 10000,
        availableSeats: 8,
      },
    ]);
  });
});
