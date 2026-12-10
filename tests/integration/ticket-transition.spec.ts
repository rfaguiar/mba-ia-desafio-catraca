import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { Ticket } from '../../apps/backend/src/domain/ticket/ticket.entity.js';
import { PrismaUnitOfWork } from '../../apps/backend/src/infra/persistence/prisma-unit-of-work.js';
import { TicketReservationPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket-reservation.prisma.repository.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';
import { ApplyGatewayDecisionUseCase } from '../../apps/backend/src/usecase/ticket/apply-gateway-decision.usecase.js';
import { ReserveTicketUseCase } from '../../apps/backend/src/usecase/ticket/reserve-ticket.usecase.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const ticketIds = [
  '00000000-0000-4000-8000-000000000801',
  '00000000-0000-4000-8000-000000000802',
  '00000000-0000-4000-8000-000000000803',
  '00000000-0000-4000-8000-000000000804',
] as const;
const eventId = '00000000-0000-4000-8000-000000000101';
const declinedEventId = '00000000-0000-4000-8000-000000001201';

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId: declinedEventId } },
  });
  await prisma.ticket.deleteMany({
    where: {
      OR: [
        { id: { in: [...ticketIds] } },
        { eventId: declinedEventId },
      ],
    },
  });
  await prisma.event.deleteMany({ where: { id: declinedEventId } });
  await prisma.$disconnect();
});

test('applies concurrent approval only once without changing occupancy', async () => {
  const tickets = new TicketPrismaRepository(prisma);
  const ticket = createTicket(ticketIds[0], 'pending');
  await tickets.save(ticket);
  const before = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const decidedAt = new Date();

  const results = await Promise.all([
    tickets.confirmPending(ticket.id, decidedAt),
    tickets.confirmPending(ticket.id, decidedAt),
  ]);

  expect(results.filter(Boolean)).toHaveLength(1);
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: ticket.id },
  })).resolves.toMatchObject({
    status: 'confirmed',
    updatedAt: decidedAt,
  });
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: eventId },
  })).resolves.toMatchObject({
    occupiedSeats: before.occupiedSeats,
  });
});

test.each([
  ['cancelled', ticketIds[1]],
  ['refunded', ticketIds[2]],
] as const)('ignores approval for terminal %s ticket', async (status, id) => {
  const tickets = new TicketPrismaRepository(prisma);
  await tickets.save(createTicket(id, status));
  const before = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });

  await expect(
    new ApplyGatewayDecisionUseCase(tickets).execute({
      ticketId: id,
      decision: 'approved',
      decidedAt: new Date(),
    }),
  ).resolves.toEqual({ applied: false });
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id },
  })).resolves.toMatchObject({
    status,
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: eventId },
  })).resolves.toMatchObject({ occupiedSeats: before.occupiedSeats });
});

test.each([
  ['cancelled', ticketIds[1]],
  ['refunded', ticketIds[2]],
] as const)('ignores decline for terminal %s ticket', async (status, id) => {
  const tickets = new TicketPrismaRepository(prisma);
  await tickets.save(createTicket(id, status));
  const before = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });

  await expect(
    new ApplyGatewayDecisionUseCase(tickets).execute({
      ticketId: id,
      decision: 'declined',
      decidedAt: new Date(),
    }),
  ).resolves.toEqual({ applied: false });
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id },
  })).resolves.toMatchObject({
    status,
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: eventId },
  })).resolves.toMatchObject({ occupiedSeats: before.occupiedSeats });
});

test('releases exactly one seat so a new reservation is accepted', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: declinedEventId,
      ownerId: owner.id,
      name: 'Decline release',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 1,
      priceCents: 10000,
      status: 'published',
    },
  });
  const tickets = new TicketPrismaRepository(prisma);
  const declined = createTicket(ticketIds[3], 'pending', declinedEventId);
  await tickets.save(declined);
  const unitOfWork = new PrismaUnitOfWork(prisma);

  const results = await Promise.all([
    unitOfWork.run(() =>
      tickets.declinePending(declined.id, new Date())),
    unitOfWork.run(() =>
      tickets.declinePending(declined.id, new Date())),
  ]);

  expect(results.filter(Boolean)).toHaveLength(1);
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: declinedEventId },
  })).resolves.toMatchObject({ occupiedSeats: 0 });

  const reserve = new ReserveTicketUseCase(
    tickets,
    new TicketReservationPrismaRepository(),
    unitOfWork,
  );
  await expect(reserve.execute({
    channel: 'partner',
    eventId: declinedEventId,
    buyerEmail: 'replacement@example.com',
    cardNumber: ['4000', '0000', '0000', '0001'].join(''),
  })).resolves.toMatchObject({
    eventId: declinedEventId,
    status: 'pending',
  });
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: declinedEventId },
  })).resolves.toMatchObject({ occupiedSeats: 1 });
});

function createTicket(
  id: string,
  status: string,
  targetEventId = eventId,
): Ticket {
  return Ticket.restore({
    id,
    code: `TRN${id.slice(-7)}`,
    eventId: targetEventId,
    participantId: null,
    buyerEmail: `${id.slice(-4)}@example.com`,
    channel: 'partner',
    status,
    checkedIn: false,
    checkedInAt: null,
    priceCents: 10000,
    createdAt: new Date('2027-01-10T18:00:00.000Z'),
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
}
