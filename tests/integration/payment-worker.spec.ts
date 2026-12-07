import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { Ticket } from '../../apps/backend/src/domain/ticket/ticket.entity.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000001301';
const ticketIds = [
  '00000000-0000-4000-8000-000000000905',
  '00000000-0000-4000-8000-000000000906',
] as const;
const jobIds = [
  '00000000-0000-4000-8000-000000000915',
  '00000000-0000-4000-8000-000000000916',
] as const;
const workerWait = { timeout: 10_000, interval: 50 };

beforeAll(prepareEventAndJobs);

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { id: { in: [...jobIds] } },
  });
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.$disconnect();
});

test('runtime worker applies and completes a valid payment job', async () => {
  await vi.waitFor(async () => {
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: ticketIds[0] },
    })).resolves.toMatchObject({ status: 'confirmed' });
    await expect(prisma.foundationJob.findUniqueOrThrow({
      where: { id: jobIds[0] },
    })).resolves.toMatchObject({
      status: 'completed',
      gatewayCompletedAt: expect.any(Date),
      lockedAt: null,
      leaseExpiresAt: null,
    });
  }, workerWait);
}, 15_000);

test('unexpected payload keeps the ticket pending and job retryable', async () => {
  await vi.waitFor(async () => {
    const job = await prisma.foundationJob.findUniqueOrThrow({
      where: { id: jobIds[1] },
    });
    expect(job.attempts).toBeGreaterThanOrEqual(1);
    expect(job.status).toBe('pending');
    expect(job.lastError).toBe(
      'Ticket payment job requires only a card suffix',
    );
    expect(job.lockedAt).toBeNull();
    expect(job.leaseExpiresAt).toBeNull();
  }, workerWait);
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: ticketIds[1] },
  })).resolves.toMatchObject({ status: 'pending' });
}, 15_000);

async function prepareEventAndJobs(): Promise<void> {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Payment worker integration',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 2,
      occupiedSeats: 2,
      priceCents: 10000,
      status: 'published',
    },
  });
  const tickets = new TicketPrismaRepository(prisma);
  for (const [index, ticketId] of ticketIds.entries()) {
    await tickets.save(createTicket(ticketId, index));
    await prisma.foundationJob.create({
      data: {
        id: jobIds[index],
        kind: 'process_payment',
        ticketId,
        payload: index === 0
          ? { cardSuffix: '0001' }
          : { cardSuffix: 'invalid' },
      },
    });
  }
}

function createTicket(id: string, index: number): Ticket {
  return Ticket.restore({
    id,
    code: `PMT${id.slice(-7)}`,
    eventId,
    participantId: null,
    buyerEmail: `payment-${index}@example.com`,
    channel: 'partner',
    status: 'pending',
    checkedIn: false,
    checkedInAt: null,
    priceCents: 10000,
    createdAt: new Date('2027-01-10T18:00:00.000Z'),
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
}
