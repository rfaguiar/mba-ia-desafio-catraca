import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('materializes every F04 persistent-state prerequisite', async () => {
  const events = await prisma.event.findMany({
    where: {
      id: {
        in: [
          '00000000-0000-4000-8000-000000000201',
          '00000000-0000-4000-8000-000000000202',
          '00000000-0000-4000-8000-000000000203',
          '00000000-0000-4000-8000-000000000204',
          '00000000-0000-4000-8000-000000000205',
        ],
      },
    },
    orderBy: { id: 'asc' },
  });

  expect(events).toEqual([
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000201',
      name: 'published-5',
      capacity: 5,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000202',
      name: 'published-5-second-round',
      capacity: 5,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000203',
      name: 'draft-event',
      status: 'draft',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000204',
      name: 'cancelled-event',
      occupiedSeats: 0,
      status: 'cancelled',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000205',
      name: 'published-old-price',
      occupiedSeats: 1,
      priceCents: 12000,
      status: 'published',
    }),
  ]);

  const tickets = await prisma.ticket.findMany({
    where: {
      id: {
        in: [
          '00000000-0000-4000-8000-000000000211',
          '00000000-0000-4000-8000-000000000212',
          '00000000-0000-4000-8000-000000000213',
          '00000000-0000-4000-8000-000000000214',
          '00000000-0000-4000-8000-000000000215',
          '00000000-0000-4000-8000-000000000216',
          '00000000-0000-4000-8000-000000000217',
          '00000000-0000-4000-8000-000000000218',
        ],
      },
    },
    include: { event: true, paymentJobs: true },
    orderBy: { id: 'asc' },
  });

  expect(tickets).toHaveLength(8);
  expect(tickets.map(({ status }) => status)).toEqual([
    'cancelled',
    'refunded',
    'pending',
    'pending',
    'pending',
    'pending',
    'pending',
    'confirmed',
  ]);
  expect(
    tickets.slice(2, 7).map(({ paymentJobs }) => paymentJobs[0]?.payload),
  ).toEqual([
    { cardSuffix: '0001' },
    { cardSuffix: '0002' },
    { cardSuffix: '0003' },
    { cardSuffix: '0004' },
    { cardSuffix: '9999' },
  ]);
  expect(
    tickets.slice(2, 7).every(
      ({ event, paymentJobs }) =>
        event.occupiedSeats === 1 &&
        paymentJobs[0]?.status === 'pending' &&
        paymentJobs[0].attempts === 0,
    ),
  ).toBe(true);
  expect(
    [tickets[0], tickets[1], tickets[7]].every(
      ({ paymentJobs }) => paymentJobs[0]?.status === 'completed',
    ),
  ).toBe(true);
  expect(tickets[7]).toMatchObject({ priceCents: 10000, status: 'confirmed' });
});
