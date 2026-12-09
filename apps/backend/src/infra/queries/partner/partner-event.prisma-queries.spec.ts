import { describe, expect, test, vi } from 'vitest';
import type { EventQueries } from '../../../domain/event/event.queries.js';
import { PartnerEventPrismaQueries } from './partner-event.prisma-queries.js';

describe('PartnerEventPrismaQueries', () => {
  test('adapts the F03 public catalog with current availability', async () => {
    const eventQueries: Pick<EventQueries, 'listPublished'> = {
      listPublished: vi.fn().mockResolvedValue([
        {
          id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
          name: 'Jazz no Porão',
          startsAt: new Date('2026-12-20T21:00:00.000Z'),
          location: 'internal',
          capacity: 10,
          occupiedSeats: 2,
          availableSeats: 8,
          priceCents: 10000,
        },
      ]),
    };

    const output = await new PartnerEventPrismaQueries(
      eventQueries,
    ).listPublished();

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
