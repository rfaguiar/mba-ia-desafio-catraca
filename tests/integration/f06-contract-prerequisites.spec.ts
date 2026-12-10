import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { config } from '../../apps/backend/src/config/env.js';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f06EventFixtures,
  f06PendingPaymentJobId,
  f06TicketFixtures,
} from '../../apps/backend/prisma/f06-fixtures.js';
import { createPartnerFactory } from '../../apps/backend/tests/factories/partner.factory.js';
import { runSeed } from './helpers/run-seed.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});

beforeAll(async () => {
  await runSeed({ resetF06Fixtures: true });
});

afterAll(async () => {
  const cleanupErrors: unknown[] = [];
  try {
    await runSeed({ resetF06Fixtures: true });
  } catch (error) {
    cleanupErrors.push(error);
  } finally {
    try {
      await prisma.$disconnect();
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (cleanupErrors.length > 0) {
    throw new AggregateError(
      cleanupErrors,
      'F06 prerequisite cleanup failed',
    );
  }
});

test('seeds every canonical F06 event prerequisite consistently', async () => {
  const events = await prisma.event.findMany({
    where: { id: { in: f06EventFixtures.map(({ id }) => id) } },
  });

  expect(events).toHaveLength(f06EventFixtures.length);
  for (const fixture of f06EventFixtures) {
    const event = events.find(({ id }) => id === fixture.id);
    expect(event).toMatchObject({
      id: fixture.id,
      name: fixture.handle,
      capacity: fixture.capacity,
      occupiedSeats: fixture.occupiedSeats,
      priceCents: fixture.priceCents,
      status: fixture.status,
    });
    const occupiedTickets = await prisma.ticket.count({
      where: {
        eventId: fixture.id,
        status: { in: ['pending', 'confirmed'] },
      },
    });
    expect(occupiedTickets).toBe(fixture.occupiedSeats);
  }
});

test('seeds canonical web and partner tickets without account coupling', async () => {
  const tickets = await prisma.ticket.findMany({
    where: { id: { in: f06TicketFixtures.map(({ id }) => id) } },
  });

  expect(tickets).toHaveLength(f06TicketFixtures.length);
  for (const fixture of f06TicketFixtures) {
    const ticket = tickets.find(({ id }) => id === fixture.id);
    expect(ticket).toMatchObject({
      id: fixture.id,
      eventId: fixture.eventId,
      channel: fixture.channel,
      participantId:
        fixture.channel === 'partner' ? null : expect.any(String),
      buyerEmail:
        fixture.channel === 'partner' ? fixture.buyerEmail : null,
      status: fixture.status,
      checkedIn: false,
    });
  }
  await expect(
    prisma.foundationJob.findUniqueOrThrow({
      where: { id: f06PendingPaymentJobId },
    }),
  ).resolves.toMatchObject({
    ticketId: '00000000-0000-4000-8000-000000001712',
    kind: 'process_payment',
    payload: { cardSuffix: '0004' },
    status: 'pending',
  });
});

test('factory materializes isolated partner and web tickets opt-in', async () => {
  const factory = createPartnerFactory(prisma);
  const published = await factory.createEvent({
    handle: 'factory-published',
    capacity: 2,
    occupiedSeats: 0,
    status: 'published',
  });
  const webTicket = await factory.createTicket({
    handle: 'factory-web',
    eventId: published.id,
    channel: 'web',
    status: 'confirmed',
  });
  const partnerTicket = await factory.createTicket({
    handle: 'factory-partner',
    eventId: published.id,
    channel: 'partner',
    status: 'pending',
  });

  expect(webTicket).toMatchObject({
    eventId: published.id,
    channel: 'web',
    buyerEmail: null,
    participantId: expect.any(String),
  });
  expect(partnerTicket).toMatchObject({
    eventId: published.id,
    channel: 'partner',
    buyerEmail: 'factory-partner@example.com',
    participantId: null,
  });

  await factory.cleanup();

  const canonicalEventId =
    '00000000-0000-4000-8000-000000001701';
  const occupiedBefore = await prisma.event.findUniqueOrThrow({
    where: { id: canonicalEventId },
    select: { occupiedSeats: true },
  });
  await factory.createTicket({
    handle: 'factory-canonical-partner',
    eventId: canonicalEventId,
    channel: 'partner',
    status: 'pending',
  });
  await factory.cleanup();
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: canonicalEventId },
    select: { occupiedSeats: true },
  })).resolves.toEqual(occupiedBefore);
});
