import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import {
  ReservationConflictError,
  SoldOutError,
} from '../../apps/backend/src/domain/ticket/errors.js';
import { PrismaUnitOfWork } from '../../apps/backend/src/infra/persistence/prisma-unit-of-work.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';
import { TicketReservationPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket-reservation.prisma.repository.js';
import { ReserveTicketUseCase } from '../../apps/backend/src/usecase/ticket/reserve-ticket.usecase.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000000801';
const soldOutEventId = '00000000-0000-4000-8000-000000000901';
const historicalEventId = '00000000-0000-4000-8000-000000001001';
const lockedEventId = '00000000-0000-4000-8000-000000001002';

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: {
      ticket: {
        eventId: {
          in: [eventId, soldOutEventId, historicalEventId, lockedEventId],
        },
      },
    },
  });
  await prisma.ticket.deleteMany({
    where: {
      eventId: {
        in: [eventId, soldOutEventId, historicalEventId, lockedEventId],
      },
    },
  });
  await prisma.event.deleteMany({
    where: {
      id: { in: [eventId, soldOutEventId, historicalEventId, lockedEventId] },
    },
  });
  await prisma.$disconnect();
});

test('commits ticket and payment job with reconciled occupied seats', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  const participant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Reserva integrada F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 2,
      occupiedSeats: 0,
      priceCents: 17500,
      status: 'published',
    },
  });
  const reserve = createReservationUseCase();

  const output = await reserve.execute({
    channel: 'web',
    eventId,
    actorId: participant.id,
    cardNumber: '4000000000000001',
  });

  expect(output).toMatchObject({
    eventId,
    status: 'pending',
    checkedIn: false,
    priceCents: 17500,
  });
  const persistedTicket = await prisma.ticket.findUniqueOrThrow({
    where: { id: output.ticketId },
  });
  expect(persistedTicket).toMatchObject({
    eventId,
    participantId: participant.id,
    buyerEmail: null,
    channel: 'web',
    priceCents: 17500,
  });
  expect(['pending', 'confirmed']).toContain(persistedTicket.status);
  const job = await prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: output.ticketId },
  });
  expect(job).toMatchObject({
    ticketId: output.ticketId,
    kind: 'process_payment',
    payload: { cardSuffix: '0001' },
  });
  expect(['pending', 'processing', 'completed']).toContain(job.status);
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: eventId },
  })).resolves.toMatchObject({ occupiedSeats: 1 });
  expect(JSON.stringify(job)).not.toContain('4000000000000001');

  await prisma.event.update({
    where: { id: eventId },
    data: { occupiedSeats: 0 },
  });
  await expect(reserve.execute({
    channel: 'partner',
    eventId,
    buyerEmail: 'conflict@example.com',
    cardNumber: '4000000000000002',
  })).rejects.toBeInstanceOf(ReservationConflictError);
  await expect(prisma.ticket.count({
    where: { eventId },
  })).resolves.toBe(1);
  await expect(prisma.foundationJob.count({
    where: { ticket: { eventId } },
  })).resolves.toBe(1);
});

test('returns sold out without a partial ticket or payment job', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });

  await prisma.event.create({
    data: {
      id: soldOutEventId,
      ownerId: owner.id,
      name: 'Reserva esgotada F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 0,
      priceCents: 9900,
      status: 'published',
    },
  });
  const reserve = createReservationUseCase();
  await reserve.execute({
    channel: 'partner',
    eventId: soldOutEventId,
    buyerEmail: 'first@example.com',
    cardNumber: '4000000000000001',
  });

  await expect(reserve.execute({
    channel: 'partner',
    eventId: soldOutEventId,
    buyerEmail: 'second@example.com',
    cardNumber: '4000000000000002',
  })).rejects.toBeInstanceOf(SoldOutError);

  await expect(prisma.ticket.count({
    where: { eventId: soldOutEventId },
  })).resolves.toBe(1);
  await expect(prisma.foundationJob.count({
    where: { ticket: { eventId: soldOutEventId } },
  })).resolves.toBe(1);
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: soldOutEventId },
  })).resolves.toMatchObject({ occupiedSeats: 1 });
});

test('starts short payment timing from the reservation after waiting for lock', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: lockedEventId,
      ownerId: owner.id,
      name: 'Reserva após lock F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    },
  });
  const lockAcquired = deferred();
  const releaseLock = deferred();
  const lock = prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT "id"
      FROM "events"
      WHERE "id" = ${lockedEventId}::uuid
      FOR UPDATE
    `;
    lockAcquired.resolve();
    await releaseLock.promise;
  });
  await lockAcquired.promise;
  const reservationStartedAt = Date.now();
  const reservation = createReservationUseCase().execute({
    channel: 'partner',
    eventId: lockedEventId,
    buyerEmail: 'locked@example.com',
    cardNumber: '4000000000000001',
  });

  await wait(1_250);
  releaseLock.resolve();
  await lock;
  const output = await reservation;
  const [ticket, job] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: output.ticketId } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: output.ticketId },
    }),
  ]);

  expect(ticket.createdAt.getTime()).toBeGreaterThanOrEqual(
    reservationStartedAt + 1_000,
  );
  expect(job.createdAt).toEqual(ticket.createdAt);
});

test('preserves the historical price after the event price changes', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: historicalEventId,
      ownerId: owner.id,
      name: 'Preço histórico F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 2,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    },
  });
  const repository = new TicketPrismaRepository(prisma);
  const reserve = new ReserveTicketUseCase(
    repository,
    new TicketReservationPrismaRepository(),
    new PrismaUnitOfWork(prisma),
  );
  const original = await reserve.execute({
    channel: 'partner',
    eventId: historicalEventId,
    buyerEmail: 'original@example.com',
    cardNumber: '4000000000000001',
  });
  await prisma.event.update({
    where: { id: historicalEventId },
    data: { priceCents: 12000 },
  });
  const current = await reserve.execute({
    channel: 'partner',
    eventId: historicalEventId,
    buyerEmail: 'current@example.com',
    cardNumber: '4000000000000002',
  });

  const restored = await repository.findById(original.ticketId);
  expect(restored?.priceCents).toBe(10000);
  expect(current.priceCents).toBe(12000);
  expect(current.code).not.toBe(original.code);
});

function createReservationUseCase(): ReserveTicketUseCase {
  return new ReserveTicketUseCase(
    new TicketPrismaRepository(prisma),
    new TicketReservationPrismaRepository(),
    new PrismaUnitOfWork(prisma),
  );
}

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
} {
  let resolve!: () => void;
  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
