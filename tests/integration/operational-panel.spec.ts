import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { eventFixtures } from '../../apps/backend/prisma/event-fixtures.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { EventOperationsPrismaQueries } from '../../apps/backend/src/infra/queries/check-in/event-operations.prisma-queries.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const queries = new EventOperationsPrismaQueries(prisma);
const operational = f07EventFixtures[0];
const cancelled = f07EventFixtures[2];
const unused = f07TicketFixtures[0];
let ownerId = '';

beforeAll(async () => {
  ownerId = (
    await prisma.event.findUniqueOrThrow({ where: { id: operational.id } })
  ).ownerId;
  await prisma.ticket.update({
    where: { id: unused.id },
    data: { checkedIn: false, checkedInAt: null },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('aggregates independent operational counters in one snapshot', async () => {
  await expect(
    queries.getSnapshot(operational.id, ownerId),
  ).resolves.toMatchObject({
    eventId: operational.id,
    eventStatus: 'published',
    confirmed: 2,
    pending: 1,
    checkIns: 1,
    availableSeats: 7,
    revenueCents: 22_000,
    refunded: 1,
  });
});

test('forces zero seats for a cancelled event', async () => {
  await expect(
    queries.getSnapshot(cancelled.id, ownerId),
  ).resolves.toMatchObject({
    eventStatus: 'cancelled',
    availableSeats: 0,
    revenueCents: 12_000,
  });
});

test('does not expose an operational snapshot for a draft event', async () => {
  await expect(
    queries.getSnapshot(eventFixtures[0]!.id, ownerId),
  ).resolves.toBeNull();
});

test('preserves revenue sums above the PostgreSQL integer range', async () => {
  await prisma.ticket.updateMany({
    where: {
      id: { in: f07TicketFixtures.slice(0, 2).map(({ id }) => id) },
      status: 'confirmed',
    },
    data: { priceCents: 1_100_000_000 },
  });

  try {
    await expect(
      queries.getSnapshot(operational.id, ownerId),
    ).resolves.toMatchObject({
      revenueCents: 2_200_000_000,
    });
  } finally {
    await Promise.all(
      f07TicketFixtures.slice(0, 2).map((fixture) =>
        prisma.ticket.update({
          where: { id: fixture.id },
          data: { priceCents: fixture.priceCents },
        }),
      ),
    );
  }
});

test('does not disclose a snapshot to a different owner', async () => {
  const ownerB = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-b@catraca.local' },
  });
  await expect(
    queries.getSnapshot(operational.id, ownerB.id),
  ).resolves.toBeNull();
});
