import { describe, expect, test } from 'vitest';
import { PartnerEventInMemoryQueries } from './partner-event.in-memory-queries.js';

describe('PartnerEventInMemoryQueries', () => {
  test('returns the configured partner catalog without changing its shape', async () => {
    const event = {
      id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
      name: 'Jazz no Porão',
      startsAt: '2026-12-20T21:00:00.000Z',
      priceCents: 10000,
      availableSeats: 8,
    };

    await expect(
      new PartnerEventInMemoryQueries([event]).listPublished(),
    ).resolves.toEqual([event]);
  });
});
