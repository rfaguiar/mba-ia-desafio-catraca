import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { SoldOutError } from '../../apps/backend/src/domain/ticket/errors.js';
import { PrismaUnitOfWork } from '../../apps/backend/src/infra/persistence/prisma-unit-of-work.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';
import { TicketReservationPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket-reservation.prisma.repository.js';
import { ReserveTicketUseCase } from '../../apps/backend/src/usecase/ticket/reserve-ticket.usecase.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const eventIds = [
  '00000000-0000-4000-8000-000000001101',
  '00000000-0000-4000-8000-000000001102',
] as const;

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId: { in: [...eventIds] } } },
  });
  await prisma.ticket.deleteMany({ where: { eventId: { in: [...eventIds] } } });
  await prisma.event.deleteMany({ where: { id: { in: [...eventIds] } } });
  await prisma.$disconnect();
});

test('serializes two independent rounds of 30 reservations at capacity 5', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  for (const eventId of eventIds) {
    await prisma.event.create({
      data: {
        id: eventId,
        ownerId: owner.id,
        name: `Concorrência ${eventId.slice(-1)}`,
        startsAt: new Date(Date.now() + 86_400_000),
        location: 'Online',
        capacity: 5,
        occupiedSeats: 0,
        priceCents: 10000,
        status: 'published',
      },
    });
  }

  for (const [round, eventId] of eventIds.entries()) {
    const reserve = createReservationUseCase();
    const results = await Promise.allSettled(
      Array.from({ length: 30 }, (_, index) =>
        reserve.execute({
          channel: 'partner',
          eventId,
          buyerEmail: `round-${round + 1}-${index}@example.com`,
          cardNumber: `400000000000${String(index).padStart(4, '0')}`,
        })),
    );
    const accepted = results.filter(
      (result) => result.status === 'fulfilled',
    );
    const rejected = results.filter(
      (result) => result.status === 'rejected',
    );

    expect(accepted).toHaveLength(5);
    expect(rejected).toHaveLength(25);
    expect(
      accepted.map(
        (result) =>
          result.status === 'fulfilled' && {
            status: result.value.status,
            eventId: result.value.eventId,
            priceCents: result.value.priceCents,
          },
      ),
    ).toEqual(
      Array.from({ length: 5 }, () => ({
        status: 'pending',
        eventId,
        priceCents: 10000,
      })),
    );
    const acceptedCodes = accepted.map(
      (result) => result.status === 'fulfilled' && result.value.code,
    );
    expect(new Set(acceptedCodes).size).toBe(5);
    expect(
      rejected.every(
        (result) =>
          result.status === 'rejected' &&
          result.reason instanceof SoldOutError,
      ),
    ).toBe(true);
    await expect(prisma.ticket.count({
      where: { eventId },
    })).resolves.toBe(5);
    await expect(prisma.foundationJob.count({
      where: { ticket: { eventId } },
    })).resolves.toBe(5);
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    })).resolves.toMatchObject({
      capacity: 5,
      occupiedSeats: 5,
    });
  }
});

function createReservationUseCase(): ReserveTicketUseCase {
  return new ReserveTicketUseCase(
    new TicketPrismaRepository(prisma),
    new TicketReservationPrismaRepository(),
    new PrismaUnitOfWork(prisma),
  );
}
