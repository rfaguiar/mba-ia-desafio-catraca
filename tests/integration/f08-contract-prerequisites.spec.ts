import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f08EventFixtures,
  f08TicketFixtures,
} from '../../apps/backend/prisma/f08-fixtures.js';
import { f07EventFixtures } from '../../apps/backend/prisma/f07-fixtures.js';
import { f04EventFixtures } from '../../apps/backend/prisma/f04-fixtures.js';
import { EventCancellationPrismaRepository } from '../../apps/backend/src/infra/repository/event/event-cancellation.prisma-repository.js';
import { config } from '../../apps/backend/src/config/env.js';
import { createEventCancellationFactory } from '../../apps/backend/tests/factories/event-cancellation.factory.js';
import {
  runMigrations,
  runSeed,
} from './helpers/run-seed.js';

const databaseName = `f08_fixtures_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
let databaseCreated = false;

beforeAll(async () => {
  await adminPrisma.$connect();
  await adminPrisma.$executeRawUnsafe(
    `CREATE DATABASE "${databaseName}"`,
  );
  databaseCreated = true;
  await runMigrations(databaseUrl);
  await prisma.$connect();
});

afterAll(async () => {
  try {
    await prisma.$disconnect();
  } finally {
    if (databaseCreated) {
      await adminPrisma.$executeRawUnsafe(
        `DROP DATABASE "${databaseName}" WITH (FORCE)`,
      );
    }
    await adminPrisma.$disconnect();
  }
});

test('keeps F08 fixtures opt-in and reproducible when activated', async () => {
  await runSeed({ databaseUrl });
  await expect(prisma.eventCancellationEvent.findUnique({
    where: {
      eventId: '00000000-0000-4000-8000-000000000104',
    },
  })).resolves.toMatchObject({
    type: 'event.cancelled.v1',
    refundedCount: 0,
    cancelledCount: 0,
  });
  await expect(
    prisma.event.count({
      where: { id: { in: f08EventFixtures.map(({ id }) => id) } },
    }),
  ).resolves.toBe(0);

  await runSeed({
    activateF08CancellationFixtures: true,
    databaseUrl,
  });
  const firstSnapshot = await fixtureSnapshot();
  await runSeed({
    activateF08CancellationFixtures: true,
    databaseUrl,
  });
  await expect(fixtureSnapshot()).resolves.toEqual(firstSnapshot);
});

test('materializes and resets cancelled F06 fixtures with durable snapshots',
  async () => {
    await runSeed({ resetF06Fixtures: true, databaseUrl });
    const cancelledEvent = await prisma.event.findUniqueOrThrow({
      where: { id: '00000000-0000-4000-8000-000000001705' },
      select: { id: true },
    });

    await expect(
      prisma.eventCancellationEvent.findUnique({
        where: { eventId: cancelledEvent.id },
      }),
    ).resolves.toMatchObject({
      type: 'event.cancelled.v1',
      refundedCount: 0,
      cancelledCount: 0,
    });
    await expect(runSeed({
      resetF06Fixtures: true,
      databaseUrl,
    })).resolves.toBeUndefined();
  });

test('materializes and resets cancelled F07 fixtures with durable snapshots',
  async () => {
    await runSeed({ resetF07Fixtures: true, databaseUrl });
    const cancelledEvent = f07EventFixtures.find(
      ({ status }) => status === 'cancelled',
    );
    if (!cancelledEvent) throw new Error('F07 cancelled fixture is missing');
    await expect(prisma.eventCancellationEvent.findUnique({
      where: { eventId: cancelledEvent.id },
    })).resolves.toMatchObject({
      type: 'event.cancelled.v1',
      refundedCount: 0,
      cancelledCount: 0,
    });
    await expect(runSeed({
      resetF07Fixtures: true,
      databaseUrl,
    })).resolves.toBeUndefined();
  });

test('clears stale F04 cancellation snapshots before reset', async () => {
  const publishedEvent = f04EventFixtures.find(
    ({ handle }) => handle === 'published-5',
  );
  if (!publishedEvent) throw new Error('F04 published fixture is missing');
  await runSeed({ resetF04Fixtures: true, databaseUrl });
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: publishedEvent.id },
  });
  await prisma.eventCancellationEvent.create({
    data: {
      id: randomUUID(),
      eventId: event.id,
      actorId: event.ownerId,
      cancelledAt: new Date(),
      refundedCount: 1,
      cancelledCount: 0,
    },
  });

  await runSeed({ resetF04Fixtures: true, databaseUrl });
  await expect(prisma.eventCancellationEvent.findUnique({
    where: { eventId: event.id },
  })).resolves.toBeNull();
  await expect(
    new EventCancellationPrismaRepository(prisma).cancel({
      eventId: event.id,
      actorId: event.ownerId,
      cancelledAt: new Date(),
    }),
  ).resolves.toMatchObject({ idempotent: false });
});

test('loads F08 test configuration and declarative transition matrix', async () => {
  expect(config).toMatchObject({
    cancellationTimeoutMs: 10_000,
    f08PreparationProbesEnabled: true,
  });
  const matrix = JSON.parse(
    await readFile(
      new URL('../fixtures/f08/cancellation-cases.json', import.meta.url),
      'utf8',
    ),
  ) as Array<{
    sourceStatus: string;
    expectedStatus: string;
    transitioned: boolean;
  }>;

  expect(matrix).toEqual([
    {
      sourceStatus: 'confirmed',
      expectedStatus: 'refunded',
      transitioned: true,
    },
    {
      sourceStatus: 'pending',
      expectedStatus: 'cancelled',
      transitioned: true,
    },
    {
      sourceStatus: 'declined',
      expectedStatus: 'declined',
      transitioned: false,
    },
    {
      sourceStatus: 'cancelled',
      expectedStatus: 'cancelled',
      transitioned: false,
    },
    {
      sourceStatus: 'refunded',
      expectedStatus: 'refunded',
      transitioned: false,
    },
  ]);
});

test('seeds canonical organizers, participant, events, tickets, and jobs', async () => {
  const [organizerA, organizerB, participant] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-a@catraca.local' },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-b@catraca.local' },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'participant@catraca.local' },
    }),
  ]);
  expect(organizerA.role).toBe('organizer');
  expect(organizerB.role).toBe('organizer');
  expect(participant.role).toBe('participant');

  const events = await prisma.event.findMany({
    where: { id: { in: f08EventFixtures.map(({ id }) => id) } },
    orderBy: { id: 'asc' },
  });
  expect(events).toHaveLength(f08EventFixtures.length);
  for (const fixture of f08EventFixtures) {
    const event = events.find(({ id }) => id === fixture.id);
    expect(event).toMatchObject({
      id: fixture.id,
      name: fixture.handle,
      ownerId:
        fixture.ownerEmail === 'organizer-a@catraca.local'
          ? organizerA.id
          : organizerB.id,
      status: fixture.status,
      occupiedSeats: fixture.occupiedSeats,
    });
  }

  const tickets = await prisma.ticket.findMany({
    where: { id: { in: f08TicketFixtures.map(({ id }) => id) } },
    include: { paymentJobs: true },
    orderBy: { id: 'asc' },
  });
  expect(tickets).toHaveLength(f08TicketFixtures.length);
  for (const fixture of f08TicketFixtures) {
    expect(
      tickets.find(({ id }) => id === fixture.id),
    ).toMatchObject({
      eventId: fixture.eventId,
      code: fixture.code,
      status: fixture.status,
      priceCents: fixture.priceCents,
      checkedIn: fixture.checkedIn,
      paymentJobs: fixture.job
        ? [
            expect.objectContaining({
              status: fixture.job.status,
              payload: { cardSuffix: fixture.job.cardSuffix },
            }),
          ]
        : [],
    });
  }

  const cancelledFixture = f08EventFixtures.find(
    ({ handle }) => handle === 'cancelled-event',
  );
  if (!cancelledFixture) throw new Error('cancelled-event fixture missing');
  await expect(
    prisma.eventCancellationEvent.findUniqueOrThrow({
      where: { eventId: cancelledFixture.id },
    }),
  ).resolves.toMatchObject({
    type: 'event.cancelled.v1',
    actorId: organizerA.id,
    refundedCount: 2,
    cancelledCount: 1,
  });
});

test('reseed removes purchases added after the canonical F08 reset', async () => {
  const event = f08EventFixtures.find(
    ({ handle }) => handle === 'cancellable-event',
  );
  if (!event) throw new Error('cancellable-event fixture missing');
  const extraTicketId = randomUUID();
  const extraJobId = randomUUID();

  await prisma.ticket.create({
    data: {
      id: extraTicketId,
      eventId: event.id,
      channel: 'partner',
      buyerEmail: 'f08-extra@example.com',
      priceCents: 10_000,
      code: `F08-EXTRA-${extraTicketId.slice(0, 8).toUpperCase()}`,
      status: 'pending',
      paymentJobs: {
        create: {
          id: extraJobId,
          kind: 'process_payment',
          payload: { cardSuffix: '0003' },
          status: 'pending',
          availableAt: new Date('9999-12-31T00:00:00.000Z'),
        },
      },
    },
  });

  await runSeed({
    activateF08CancellationFixtures: true,
    databaseUrl,
  });

  await expect(
    prisma.ticket.findUnique({ where: { id: extraTicketId } }),
  ).resolves.toBeNull();
  await expect(
    prisma.foundationJob.findUnique({ where: { id: extraJobId } }),
  ).resolves.toBeNull();
  await expect(
    prisma.ticket.count({
      where: { eventId: { in: f08EventFixtures.map(({ id }) => id) } },
    }),
  ).resolves.toBe(f08TicketFixtures.length);
});

test('factory materializes and cleans isolated cancellation states', async () => {
  const factory = createEventCancellationFactory(prisma);
  try {
    const scenario = await factory.createScenario({
      handle: 'factory-cancellation',
      eventStatus: 'cancelled',
      tickets: [
        { handle: 'confirmed', status: 'confirmed', checkedIn: true },
        { handle: 'pending', status: 'pending' },
        { handle: 'declined', status: 'declined' },
        { handle: 'cancelled', status: 'cancelled' },
        { handle: 'refunded', status: 'refunded' },
      ],
      createCancellationEvent: true,
    });

    expect(scenario.event).toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
      cancelledAt: expect.any(Date),
      cancelledById: scenario.owner.id,
    });
    expect(scenario.tickets.map(({ status }) => status)).toEqual([
      'confirmed',
      'pending',
      'declined',
      'cancelled',
      'refunded',
    ]);
    await expect(
      prisma.foundationJob.findMany({
        where: { ticketId: { in: scenario.tickets.map(({ id }) => id) } },
      }),
    ).resolves.toHaveLength(5);
    expect(scenario.cancellationEvent).toMatchObject({
      eventId: scenario.event.id,
      actorId: scenario.owner.id,
    });
  } finally {
    await factory.cleanup();
  }

  const publishedFactory = createEventCancellationFactory(prisma);
  try {
    const scenario = await publishedFactory.createScenario({
      handle: 'factory-active-occupancy',
      eventStatus: 'published',
      tickets: [
        { handle: 'confirmed', status: 'confirmed' },
        { handle: 'pending', status: 'pending' },
        { handle: 'declined', status: 'declined' },
        { handle: 'cancelled', status: 'cancelled' },
        { handle: 'refunded', status: 'refunded' },
      ],
    });
    expect(scenario.event.occupiedSeats).toBe(2);
  } finally {
    await publishedFactory.cleanup();
  }

  await expect(
    prisma.event.count({ where: { name: 'factory-cancellation' } }),
  ).resolves.toBe(0);
});

test('factory cleanup removes cancellation events created outside the factory', async () => {
  const factory = createEventCancellationFactory(prisma);
  let eventId: string | undefined;
  try {
    const scenario = await factory.createScenario({
      handle: 'factory-system-cancellation',
      eventStatus: 'published',
      tickets: [
        { handle: 'confirmed', status: 'confirmed' },
        { handle: 'pending', status: 'pending' },
      ],
    });
    eventId = scenario.event.id;
    const cancelledAt = new Date();
    await prisma.event.update({
      where: { id: eventId },
      data: {
        status: 'cancelled',
        occupiedSeats: 0,
        cancelledAt,
        cancelledById: scenario.owner.id,
      },
    });
    await prisma.eventCancellationEvent.create({
      data: {
        id: randomUUID(),
        eventId,
        actorId: scenario.owner.id,
        cancelledAt,
        refundedCount: 1,
        cancelledCount: 1,
      },
    });
  } finally {
    await factory.cleanup();
  }

  if (!eventId) throw new Error('Factory scenario was not created');
  await expect(
    prisma.eventCancellationEvent.findUnique({ where: { eventId } }),
  ).resolves.toBeNull();
  await expect(
    prisma.event.findUnique({ where: { id: eventId } }),
  ).resolves.toBeNull();
});

async function fixtureSnapshot() {
  const [events, tickets, jobs, cancellationEvents] = await Promise.all([
    prisma.event.findMany({
      where: { id: { in: f08EventFixtures.map(({ id }) => id) } },
      orderBy: { id: 'asc' },
    }),
    prisma.ticket.findMany({
      where: { id: { in: f08TicketFixtures.map(({ id }) => id) } },
      orderBy: { id: 'asc' },
    }),
    prisma.foundationJob.findMany({
      where: {
        ticketId: { in: f08TicketFixtures.map(({ id }) => id) },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.eventCancellationEvent.findMany({
      where: { eventId: { in: f08EventFixtures.map(({ id }) => id) } },
      orderBy: { eventId: 'asc' },
    }),
  ]);
  return {
    events: events.map((event) => ({
      id: event.id,
      ownerId: event.ownerId,
      name: event.name,
      startsAt: event.startsAt,
      location: event.location,
      capacity: event.capacity,
      occupiedSeats: event.occupiedSeats,
      priceCents: event.priceCents,
      status: event.status,
      cancelledAt: event.cancelledAt,
      cancelledById: event.cancelledById,
    })),
    tickets: tickets.map((ticket) => ({
      id: ticket.id,
      eventId: ticket.eventId,
      participantId: ticket.participantId,
      channel: ticket.channel,
      buyerEmail: ticket.buyerEmail,
      priceCents: ticket.priceCents,
      code: ticket.code,
      status: ticket.status,
      checkedIn: ticket.checkedIn,
      checkedInAt: ticket.checkedInAt,
    })),
    jobs: jobs.map((job) => ({
      id: job.id,
      kind: job.kind,
      payload: job.payload,
      ticketId: job.ticketId,
      status: job.status,
      attempts: job.attempts,
      availableAt: job.availableAt,
      lockedAt: job.lockedAt,
      leaseExpiresAt: job.leaseExpiresAt,
      gatewayCompletedAt: job.gatewayCompletedAt,
      completedAt: job.completedAt,
      lastError: job.lastError,
    })),
    cancellationEvents: cancellationEvents.map(
      (event) => ({
        id: event.id,
        eventId: event.eventId,
        type: event.type,
        aggregateVersion: event.aggregateVersion,
        actorId: event.actorId,
        cancelledAt: event.cancelledAt,
        refundedCount: event.refundedCount,
        cancelledCount: event.cancelledCount,
      }),
    ),
  };
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}
