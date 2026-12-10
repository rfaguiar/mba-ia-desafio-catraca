import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f06EventFixtures,
  f06PendingPaymentJobId,
  f06TicketFixtures,
} from '../../apps/backend/prisma/f06-fixtures.js';
import { createPartnerFactory } from '../../apps/backend/tests/factories/partner.factory.js';
import { runSeed, testDatabaseUrl } from './helpers/run-seed.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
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
  try {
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
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: canonicalEventId },
      select: { occupiedSeats: true },
    })).resolves.toMatchObject({
      occupiedSeats: occupiedBefore.occupiedSeats + 1,
    });

    const soldOutEventId =
      '00000000-0000-4000-8000-000000001706';
    const stateBefore = await Promise.all([
      prisma.ticket.count({ where: { eventId: soldOutEventId } }),
      prisma.foundationJob.count({
        where: { ticket: { eventId: soldOutEventId } },
      }),
    ]);
    await expect(factory.createTicket({
      handle: 'factory-sold-out',
      eventId: soldOutEventId,
      channel: 'partner',
      status: 'pending',
    })).rejects.toThrow();
    await expect(Promise.all([
      prisma.ticket.count({ where: { eventId: soldOutEventId } }),
      prisma.foundationJob.count({
        where: { ticket: { eventId: soldOutEventId } },
      }),
    ])).resolves.toEqual(stateBefore);
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: soldOutEventId },
      select: { occupiedSeats: true },
    })).resolves.toMatchObject({ occupiedSeats: 5 });
  } finally {
    await factory.cleanup();
  }

  await expect(prisma.event.findUniqueOrThrow({
    where: { id: '00000000-0000-4000-8000-000000001701' },
    select: { occupiedSeats: true },
  })).resolves.toMatchObject({ occupiedSeats: 2 });
});
