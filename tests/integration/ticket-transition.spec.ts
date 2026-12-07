import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { Ticket } from '../../apps/backend/src/domain/ticket/ticket.entity.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const ticketIds = [
  '00000000-0000-4000-8000-000000000801',
  '00000000-0000-4000-8000-000000000802',
  '00000000-0000-4000-8000-000000000803',
] as const;
const eventId = '00000000-0000-4000-8000-000000000101';

afterAll(async () => {
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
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
  [ticketIds[1], 'cancelled'],
  [ticketIds[2], 'refunded'],
] as const)('ignores approval for a terminal %s ticket', async (id, status) => {
  const tickets = new TicketPrismaRepository(prisma);
  await tickets.save(createTicket(id, status));

  await expect(
    tickets.confirmPending(id, new Date()),
  ).resolves.toBe(false);
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id },
  })).resolves.toMatchObject({ status });
});

function createTicket(id: string, status: string): Ticket {
  return Ticket.restore({
    id,
    code: `TRN${id.slice(-7)}`,
    eventId,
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
