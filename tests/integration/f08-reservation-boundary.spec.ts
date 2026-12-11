import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { EventNotAvailableError } from '../../apps/backend/src/domain/ticket/errors.js';
import { PrismaUnitOfWork } from '../../apps/backend/src/infra/persistence/prisma-unit-of-work.js';
import { EventCancellationPrismaRepository } from '../../apps/backend/src/infra/repository/event/event-cancellation.prisma-repository.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';
import { TicketReservationPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket-reservation.prisma.repository.js';
import { ReserveTicketUseCase } from '../../apps/backend/src/usecase/ticket/reserve-ticket.usecase.js';
import { createEventCancellationFactory } from '../../apps/backend/tests/factories/event-cancellation.factory.js';
import { EventPrismaQueries } from '../../apps/backend/src/infra/queries/event/event.prisma-queries.js';
import { PartnerEventPrismaQueries } from '../../apps/backend/src/infra/queries/partner/partner-event.prisma-queries.js';
import { toAvailableCatalogEventOutput } from '../../apps/backend/src/usecase/event/list-available-catalog-events.dto.js';
import { toOwnerEventSummary } from '../../apps/backend/src/usecase/event/list-owner-events.dto.js';

const databaseName = `f08_reservation_${randomUUID().replaceAll('-', '')}`;
const databaseUrl = withDatabase(config.databaseUrl, databaseName);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const adminPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const factory = createEventCancellationFactory(prisma);
let databaseCreated = false;

beforeAll(async () => {
  await adminPrisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
  databaseCreated = true;
  await prisma.$connect();
  await applyMigrations();
  await prisma.user.create({
    data: {
      id: randomUUID(),
      email: 'organizer-a@catraca.local',
      name: 'Organizador A',
      passwordHash: 'persisted-hash',
      role: 'organizer',
    },
  });
});

afterAll(async () => {
  try {
    await factory.cleanup();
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

test('rejects a cancelled event before creating a ticket or payment job',
  async () => {
    const scenario = await factory.createScenario({
      handle: 'cancelled-reservation',
      eventStatus: 'cancelled',
      tickets: [],
      createCancellationEvent: true,
    });

    await expect(createReservationUseCase().execute({
      channel: 'partner',
      eventId: scenario.event.id,
      buyerEmail: 'buyer@example.com',
      cardNumber: '4000000000000001',
    })).rejects.toBeInstanceOf(EventNotAvailableError);
    await expect(prisma.ticket.count({
      where: { eventId: scenario.event.id },
    })).resolves.toBe(0);
    await expect(prisma.foundationJob.count({
      where: { ticket: { eventId: scenario.event.id } },
    })).resolves.toBe(0);
  });

test('cancels a reservation committed immediately before cancellation',
  async () => {
    const scenario = await factory.createScenario({
      handle: 'reservation-before-cancellation',
      eventStatus: 'published',
      tickets: [
        { handle: 'confirmed', status: 'confirmed' },
        { handle: 'pending', status: 'pending' },
        { handle: 'declined', status: 'declined' },
      ],
    });
    expect(scenario.event.occupiedSeats).toBe(2);

    await createReservationUseCase().execute({
      channel: 'partner',
      eventId: scenario.event.id,
      buyerEmail: 'before-cancel@example.com',
      cardNumber: '4000000000000001',
    });
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: scenario.event.id },
      select: { occupiedSeats: true },
    })).resolves.toEqual({ occupiedSeats: 3 });

    const repository = new EventCancellationPrismaRepository(prisma);
    await repository.cancel({
      eventId: scenario.event.id,
      actorId: scenario.owner.id,
      cancelledAt: new Date(),
    });

    const tickets = await prisma.ticket.findMany({
      where: { eventId: scenario.event.id },
      select: { status: true },
    });
    expect(tickets.filter(({ status }) => status === 'refunded'))
      .toHaveLength(1);
    expect(tickets.filter(({ status }) => status === 'cancelled'))
      .toHaveLength(2);
    expect(tickets.filter(({ status }) => status === 'declined'))
      .toHaveLength(1);
  });

test('waits on the event lock and observes cancellation committed first',
  async () => {
    const scenario = await factory.createScenario({
      handle: 'reservation-race',
      eventStatus: 'published',
      tickets: [],
    });

    const cancellationLock = deferred();
    const releaseCancellation = deferred();
    const cancellationBackendPid = deferredNumber();
    const cancellation = prisma.$transaction(async (transaction) => {
      const [backend] = await transaction.$queryRaw<{ pid: number }[]>`
        SELECT pg_backend_pid()::int AS "pid"
      `;
      cancellationBackendPid.resolve(backend!.pid);
      await transaction.$queryRaw`
        SELECT "id"
        FROM "events"
        WHERE "id" = ${scenario.event.id}::uuid
        FOR UPDATE
      `;
      cancellationLock.resolve();
      await releaseCancellation.promise;
      await transaction.event.update({
        where: { id: scenario.event.id },
        data: {
          status: 'cancelled',
          occupiedSeats: 0,
          cancelledAt: new Date(),
          cancelledById: scenario.owner.id,
        },
      });
    });
    await cancellationLock.promise;
    const blockerPid = await cancellationBackendPid.promise;

    const reservation = createReservationUseCase().execute({
      channel: 'partner',
      eventId: scenario.event.id,
      buyerEmail: 'racing@example.com',
      cardNumber: '4000000000000001',
    });
    await waitForBlockedEventReservation(blockerPid);
    releaseCancellation.resolve();
    await cancellation;

    await expect(reservation).rejects.toMatchObject({
      code: 'event_not_available',
      status: 404,
    });
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: scenario.event.id },
    })).resolves.toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
    });
    await expect(prisma.ticket.count({
      where: { eventId: scenario.event.id },
    })).resolves.toBe(0);
    await expect(prisma.foundationJob.count({
      where: { ticket: { eventId: scenario.event.id } },
    })).resolves.toBe(0);
  });

test('serializes thirty simultaneous reservations behind cancellation',
  async () => {
    const scenario = await factory.createScenario({
      handle: 'reservation-wave',
      eventStatus: 'published',
      tickets: [],
    });
    const cancellationLock = deferred();
    const releaseCancellation = deferred();
    const cancellationBackendPid = deferredNumber();
    const cancellation = prisma.$transaction(async (transaction) => {
      const [backend] = await transaction.$queryRaw<{ pid: number }[]>`
        SELECT pg_backend_pid()::int AS "pid"
      `;
      cancellationBackendPid.resolve(backend!.pid);
      await transaction.$queryRaw`
        SELECT "id"
        FROM "events"
        WHERE "id" = ${scenario.event.id}::uuid
        FOR UPDATE
      `;
      cancellationLock.resolve();
      await releaseCancellation.promise;
      await transaction.event.update({
        where: { id: scenario.event.id },
        data: {
          status: 'cancelled',
          occupiedSeats: 0,
          cancelledAt: new Date(),
          cancelledById: scenario.owner.id,
        },
      });
    });
    await cancellationLock.promise;
    const blockerPid = await cancellationBackendPid.promise;

    const reservationClients = Array.from({ length: 30 }, () =>
      new PrismaClient({
        adapter: new PrismaPg({ connectionString: databaseUrl }),
      }));
    const reservations = reservationClients.map((client, index) =>
      createReservationUseCase(client).execute({
        channel: 'partner',
        eventId: scenario.event.id,
        buyerEmail: `wave-${index}@example.com`,
        cardNumber: '4000000000000001',
      }),
    );
    try {
      await waitForBlockedEventReservations(blockerPid, 30);
    } finally {
      releaseCancellation.resolve();
    }
    await cancellation;

    const results = await Promise.allSettled(reservations);
    await Promise.all(reservationClients.map((client) =>
      client.$disconnect(),
    ));
    expect(results).toHaveLength(30);
    expect(results.every(({ status }) => status === 'rejected')).toBe(true);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({
          code: 'event_not_available',
          status: 404,
        });
      }
    }
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: scenario.event.id },
    })).resolves.toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
    });
    await expect(prisma.ticket.count({
      where: { eventId: scenario.event.id },
    })).resolves.toBe(0);
  });

test('removes cancelled events from public and partner catalog projections',
  async () => {
    const published = await factory.createScenario({
      handle: 'published-catalog',
      eventStatus: 'published',
      tickets: [],
    });

    const cancelled = await factory.createScenario({
      handle: 'cancelled-catalog',
      eventStatus: 'cancelled',
      tickets: [],
      createCancellationEvent: true,
    });
    const eventQueries = new EventPrismaQueries(prisma);
    const partnerQueries = new PartnerEventPrismaQueries(eventQueries);
    const [publicEvents, partnerEvents, preparationEvents] =
      await Promise.all([
        eventQueries.listPublished(),
        partnerQueries.listPublished(),
        eventQueries.listAvailableForCatalog(),
      ]);

    expect(publicEvents.map(({ id }) => id)).toContain(published.event.id);
    expect(partnerEvents.map(({ id }) => id)).toContain(published.event.id);
    expect(
      preparationEvents.map(toAvailableCatalogEventOutput).map(({ id }) => id),
    ).toContain(published.event.id);
    expect(publicEvents.map(({ id }) => id)).not.toContain(cancelled.event.id);
  });

test('projects cancelled operations with zero revenue and refund history',
  async () => {
    const cancelled = await factory.createScenario({
      handle: 'cancelled-operations',
      eventStatus: 'cancelled',
      tickets: [
        { handle: 'refunded-one', status: 'refunded', priceCents: 10000 },
        { handle: 'refunded-two', status: 'refunded', priceCents: 9000 },
        { handle: 'declined', status: 'declined', priceCents: 8000 },
      ],
      createCancellationEvent: false,
    });
    await prisma.eventCancellationEvent.create({
      data: {
        id: randomUUID(),
        eventId: cancelled.event.id,
        actorId: cancelled.owner.id,
        cancelledAt: cancelled.event.cancelledAt!,
        refundedCount: 1,
        cancelledCount: 0,
      },
    });
    const queries = new EventPrismaQueries(prisma);
    const owned = await queries.getOwned(
      cancelled.event.id,
      cancelled.owner.id,
    );
    const snapshot = await queries.getCancelledOperationalSnapshotOutput(
      cancelled.event.id,
    );
    const output = owned && toOwnerEventSummary(owned);

    expect(output).toMatchObject({
      status: 'cancelled',
      availableSeats: 0,
      refundedCount: 2,
      isEditable: false,
      isPublishable: false,
      canSell: false,
      canCheckIn: false,
    });
    expect(output?.cancelledAt).toBe(
      cancelled.event.cancelledAt?.toISOString(),
    );
    expect(snapshot).not.toBeNull();
    expect(snapshot).toMatchObject({
      eventStatus: 'cancelled',
      availableSeats: 0,
      revenueCents: 0,
      refunded: 2,
    });
  });

test('classifies invalid ticket before a cancelled event message', async () => {
  const cancelled = await factory.createScenario({
    handle: 'cancelled-check-in',
    eventStatus: 'cancelled',
    tickets: [
      { handle: 'belonging', status: 'refunded', checkedIn: false },
    ],
    createCancellationEvent: true,
  });
  const queries = new EventPrismaQueries(prisma);
  const ticket = await queries.classifyCheckInTicket(
    cancelled.event.id,
    cancelled.tickets[0]!.code,
    cancelled.event.status,
  );
  const invalid = await queries.classifyCheckInTicket(
    cancelled.event.id,
    'F08-NONEXISTENT',
    cancelled.event.status,
  );

  expect(ticket).toEqual({ status: 409, message: 'Evento cancelado' });
  expect(invalid).toEqual({
    status: 422,
    message: 'Ingresso inválido para este evento',
  });
});

function createReservationUseCase(
  client: PrismaClient = prisma,
): ReserveTicketUseCase {
  return new ReserveTicketUseCase(
    new TicketPrismaRepository(client),
    new TicketReservationPrismaRepository(),
    new PrismaUnitOfWork(client),
  );
}

async function waitForBlockedEventReservations(
  blockerPid: number,
  expected: number,
): Promise<void> {
  const timeoutMs = 4_500;
  const maxAttempts = 1_000;
  const deadline = performance.now() + timeoutMs;
  let attempts = 0;
  while (attempts < maxAttempts && performance.now() < deadline) {
    attempts += 1;
    const blocked = await prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS "count"
      FROM "pg_stat_activity" AS "activity"
      WHERE "activity"."datname" = current_database()
        AND "activity"."wait_event_type" = 'Lock'
        AND "activity"."pid" <> ${blockerPid}
    `;
    if ((blocked[0]?.count ?? 0) >= expected) return;
  }
  throw new Error(
    `${expected} reservations did not block on event lock after ` +
    `${attempts} attempts within ${timeoutMs}ms (pid ${blockerPid})`,
  );
}

async function applyMigrations(): Promise<void> {
  for (const directory of [
    '20261203125200_foundation',
    '20261206120000_events',
    '20261207144500_tickets_and_payment_jobs',
    '20261207145500_payment_job_ticket_link',
    '20261210173000_event_cancellation',
  ]) {
    const migration = await readFile(
      new URL(
        `../../apps/backend/prisma/migrations/${directory}/migration.sql`,
        import.meta.url,
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(migration);
  }
}

function withDatabase(connectionString: string, database: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${database}`;
  return url.toString();
}

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
} {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function deferredNumber(): {
  promise: Promise<number>;
  resolve: (value: number) => void;
} {
  let resolve!: (value: number) => void;
  const promise = new Promise<number>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

async function waitForBlockedEventReservation(
  blockerPid: number,
): Promise<void> {
  const timeoutMs = 5_000;
  const maxAttempts = 1_000;
  const deadline = performance.now() + timeoutMs;
  let attempts = 0;
  while (attempts < maxAttempts && performance.now() < deadline) {
    attempts += 1;
    const blocked = await prisma.$queryRaw<{ pid: number }[]>`
      SELECT "activity"."pid"::int AS "pid"
      FROM "pg_stat_activity" AS "activity"
      WHERE "activity"."datname" = current_database()
        AND "activity"."wait_event_type" = 'Lock'
        AND ${blockerPid} = ANY(pg_blocking_pids("activity"."pid"))
        AND "activity"."query" LIKE '%FROM "events"%FOR UPDATE%'
    `;
    if (blocked[0]) return;
  }
  throw new Error(
    `Reservation did not block on event lock after ${attempts} attempts ` +
    `within ${timeoutMs}ms (pid ${blockerPid})`,
  );
}
