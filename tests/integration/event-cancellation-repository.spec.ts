import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
} from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { createEventCancellationFactory } from '../../apps/backend/tests/factories/event-cancellation.factory.js';
import { EventPrismaRepository } from '../../apps/backend/src/infra/repository/event/event.prisma.repository.js';
import { EventCancellationPrismaRepository } from '../../apps/backend/src/infra/repository/event/event-cancellation.prisma-repository.js';
import { runMigrations } from './helpers/run-seed.js';

const databaseName = `f08_transaction_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const repository = new EventCancellationPrismaRepository(prisma);
const eventRepository = new EventPrismaRepository(prisma);
const factory = createEventCancellationFactory(prisma);
let databaseCreated = false;

beforeAll(async () => {
  await adminPrisma.$connect();
  await adminPrisma.$executeRawUnsafe(
    `CREATE DATABASE "${databaseName}"`,
  );
  databaseCreated = true;
  await runMigrations(databaseUrl);
  await prisma.$connect();
  await prisma.user.createMany({
    data: [
      {
        id: randomUUID(),
        email: 'organizer-a@catraca.local',
        name: 'Organizador A',
        passwordHash: 'persisted-hash',
        role: 'organizer',
      },
      {
        id: randomUUID(),
        email: 'organizer-b@catraca.local',
        name: 'Organizador B',
        passwordHash: 'persisted-hash',
        role: 'organizer',
      },
    ],
  });
});

afterEach(async () => {
  await factory.cleanup();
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

describe('EventCancellationPrismaRepository aggregate persistence', () => {
  test('locks an owned event and persists its terminal cancellation shape', async () => {
    const scenario = await factory.createScenario({
      handle: 'aggregate-cancellation',
      eventStatus: 'published',
      tickets: [{ handle: 'confirmed', status: 'confirmed' }],
    });
    const cancelledAt = new Date('2026-12-10T18:00:00.000Z');

    const result = await repository.cancel({
      eventId: scenario.event.id,
      actorId: scenario.owner.id,
      cancelledAt,
    });

    expect(result).toMatchObject({
      idempotent: false,
      cancellation: {
        eventId: scenario.event.id,
        cancelledAt,
      },
    });
    await expect(
      prisma.event.findUniqueOrThrow({ where: { id: scenario.event.id } }),
    ).resolves.toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
      cancelledAt,
      cancelledById: scenario.owner.id,
    });
    await expect(eventRepository.findById(scenario.event.id)).resolves
      .toMatchObject({
        status: 'cancelled',
        occupiedSeats: 0,
        cancelledAt,
      });
  });

  test('returns a neutral absence for a foreign event', async () => {
    const scenario = await factory.createScenario({
      handle: 'foreign-cancellation',
      ownerEmail: 'organizer-b@catraca.local',
      eventStatus: 'published',
      tickets: [],
    });
    const ownerA = await prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-a@catraca.local' },
    });

    await expect(
      repository.cancel({
        eventId: scenario.event.id,
        actorId: ownerA.id,
        cancelledAt: new Date(),
      }),
    ).resolves.toBeNull();
    await expect(
      prisma.event.findUniqueOrThrow({ where: { id: scenario.event.id } }),
    ).resolves.toMatchObject({
      status: 'published',
      cancelledAt: null,
      cancelledById: null,
    });
  });

  test('rejects a draft event without mutating it', async () => {
    const scenario = await factory.createScenario({
      handle: 'draft-cancellation',
      eventStatus: 'draft',
      tickets: [],
    });

    await expect(
      repository.cancel({
        eventId: scenario.event.id,
        actorId: scenario.owner.id,
        cancelledAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'event_not_operable' });
    await expect(
      prisma.event.findUniqueOrThrow({ where: { id: scenario.event.id } }),
    ).resolves.toMatchObject({
      status: 'draft',
      occupiedSeats: 0,
    });
  });
});

describe('EventCancellationPrismaRepository ticket transitions', () => {
  test('transitions eligible tickets and preserves all terminal data', async () => {
    const scenario = await factory.createScenario({
      handle: 'ticket-transitions',
      eventStatus: 'published',
      tickets: [
        {
          handle: 'confirmed',
          status: 'confirmed',
          checkedIn: true,
          priceCents: 10_000,
        },
        { handle: 'pending', status: 'pending', priceCents: 9_000 },
        { handle: 'declined', status: 'declined', priceCents: 8_000 },
        { handle: 'cancelled', status: 'cancelled', priceCents: 7_000 },
        { handle: 'refunded', status: 'refunded', priceCents: 6_000 },
      ],
    });
    const originalTickets = new Map(
      scenario.tickets.map((ticket) => [ticket.id, ticket]),
    );

    const result = await repository.cancel({
      eventId: scenario.event.id,
      actorId: scenario.owner.id,
      cancelledAt: new Date(),
    });

    expect(result?.cancellation.toSnapshot(false)).toMatchObject({
      refundedCount: 1,
      cancelledCount: 1,
    });
    const tickets = await prisma.ticket.findMany({
      where: { eventId: scenario.event.id },
      orderBy: { id: 'asc' },
    });
    expect(tickets.map(({ status }) => status).sort()).toEqual([
      'cancelled',
      'cancelled',
      'declined',
      'refunded',
      'refunded',
    ]);
    for (const ticket of tickets) {
      const original = originalTickets.get(ticket.id);
      expect(ticket).toMatchObject({
        code: original?.code,
        priceCents: original?.priceCents,
        checkedIn: original?.checkedIn,
        checkedInAt: original?.checkedInAt,
      });
    }
    const confirmed = scenario.tickets[0];
    const pending = scenario.tickets[1];
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: confirmed?.id } }),
    ).resolves.toMatchObject({ status: 'refunded' });
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: pending?.id } }),
    ).resolves.toMatchObject({ status: 'cancelled' });
  });
});

describe('EventCancellationPrismaRepository jobs and durable event', () => {
  test('completes affected jobs and persists one event in the same commit', async () => {
    const scenario = await factory.createScenario({
      handle: 'jobs-and-durable-event',
      eventStatus: 'published',
      tickets: [
        { handle: 'confirmed', status: 'confirmed' },
        { handle: 'pending', status: 'pending' },
        { handle: 'declined', status: 'declined' },
      ],
    });
    const pendingJob = await prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: scenario.tickets[1]?.id },
    });
    await prisma.foundationJob.update({
      where: { id: pendingJob.id },
      data: {
        status: 'processing',
        lockedAt: new Date('2026-12-10T17:50:00.000Z'),
        leaseExpiresAt: new Date('2026-12-10T18:05:00.000Z'),
        lastError: 'gateway response in progress',
      },
    });
    const cancelledAt = new Date('2026-12-10T18:00:00.000Z');

    await repository.cancel({
      eventId: scenario.event.id,
      actorId: scenario.owner.id,
      cancelledAt,
    });

    const jobs = await prisma.foundationJob.findMany({
      where: {
        ticketId: {
          in: [scenario.tickets[0]?.id, scenario.tickets[1]?.id],
        },
      },
      orderBy: { id: 'asc' },
    });
    expect(jobs.filter(({ status }) => status === 'completed')).toHaveLength(2);
    for (const job of jobs) {
      expect(job).toMatchObject({
        lockedAt: null,
        leaseExpiresAt: null,
        lastError: null,
        completedAt: expect.any(Date),
      });
    }
    await expect(
      prisma.eventCancellationEvent.findUniqueOrThrow({
        where: { eventId: scenario.event.id },
      }),
    ).resolves.toMatchObject({
      type: 'event.cancelled.v1',
      actorId: scenario.owner.id,
      cancelledAt,
      refundedCount: 1,
      cancelledCount: 1,
      aggregateVersion: 1,
    });
  });
});

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}
