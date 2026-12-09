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
const timingEventId = '00000000-0000-4000-8000-000000001302';
const ticketIds = [
  '00000000-0000-4000-8000-000000000905',
  '00000000-0000-4000-8000-000000000906',
] as const;
const timingTicketIds = [
  '00000000-0000-4000-8000-000000000907',
  '00000000-0000-4000-8000-000000000908',
  '00000000-0000-4000-8000-000000000909',
  '00000000-0000-4000-8000-000000000910',
  '00000000-0000-4000-8000-000000000911',
] as const;
const jobIds = [
  '00000000-0000-4000-8000-000000000915',
  '00000000-0000-4000-8000-000000000916',
] as const;
const timingJobIds = [
  '00000000-0000-4000-8000-000000000917',
  '00000000-0000-4000-8000-000000000918',
  '00000000-0000-4000-8000-000000000919',
  '00000000-0000-4000-8000-000000000920',
  '00000000-0000-4000-8000-000000000921',
] as const;
const workerWait = { timeout: 10_000, interval: 50 };

beforeAll(async () => {
  await cleanup();
  await prepareEventAndJobs();
  await prepareTimingJobs();
});

afterAll(async () => {
  try {
    await cleanup();
  } finally {
    await prisma.$disconnect();
  }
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

test('honors all gateway timings without serializing short jobs', async () => {
  await vi.waitFor(async () => {
    const shortJob = await prisma.foundationJob.findUniqueOrThrow({
      where: { id: timingJobIds[2] },
    });
    expect(shortJob.status).toBe('completed');
    const longJobs = await prisma.foundationJob.findMany({
      where: { id: { in: [timingJobIds[0], timingJobIds[1]] } },
    });
    expect(longJobs.every((job) => job.status !== 'completed')).toBe(true);
  }, workerWait);

  await vi.waitFor(async () => {
    const jobs = await prisma.foundationJob.findMany({
      where: { id: { in: [...timingJobIds] } },
    });
    expect(jobs).toHaveLength(5);
    expect(jobs.every((job) => job.status === 'completed')).toBe(true);
  }, { timeout: 45_000, interval: 100 });

  const cases = [
    [timingTicketIds[0], 'confirmed', 30_000, 40_000],
    [timingTicketIds[1], 'declined', 30_000, 40_000],
    [timingTicketIds[2], 'confirmed', 2_000, 5_000],
    [timingTicketIds[3], 'declined', 2_000, 5_000],
    [timingTicketIds[4], 'declined', 2_000, 5_000],
  ] as const;
  for (const [index, [ticketId, status, minimum, maximum]] of
    cases.entries()) {
    const [ticket, job] = await Promise.all([
      prisma.ticket.findUniqueOrThrow({ where: { id: ticketId } }),
      prisma.foundationJob.findUniqueOrThrow({
        where: { id: timingJobIds[index] },
      }),
    ]);
    expect(ticket.status).toBe(status);
    if (!job.gatewayCompletedAt) {
      throw new Error('Expected completed payment gateway evidence');
    }
    const elapsed =
      job.gatewayCompletedAt.getTime() - job.createdAt.getTime();
    expect(elapsed).toBeGreaterThanOrEqual(minimum);
    expect(elapsed).toBeLessThanOrEqual(maximum);
  }
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: timingEventId },
  })).resolves.toMatchObject({ occupiedSeats: 2 });
}, 50_000);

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

async function prepareTimingJobs(): Promise<void> {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: timingEventId,
      ownerId: owner.id,
      name: 'Payment timing integration',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 5,
      occupiedSeats: 5,
      priceCents: 10000,
      status: 'published',
    },
  });
  const tickets = new TicketPrismaRepository(prisma);
  const suffixes = ['0003', '0004', '0001', '0002', '9999'] as const;
  for (const [index, ticketId] of timingTicketIds.entries()) {
    await tickets.save(createTicket(ticketId, index, timingEventId));
    await prisma.foundationJob.create({
      data: {
        id: timingJobIds[index],
        kind: 'process_payment',
        ticketId,
        payload: { cardSuffix: suffixes[index] },
      },
    });
  }
}

async function cleanup(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { id: { in: [...jobIds, ...timingJobIds] } },
  });
  await prisma.ticket.deleteMany({
    where: { id: { in: [...ticketIds, ...timingTicketIds] } },
  });
  await prisma.event.deleteMany({
    where: { id: { in: [eventId, timingEventId] } },
  });
}

function createTicket(
  id: string,
  index: number,
  targetEventId = eventId,
): Ticket {
  return Ticket.restore({
    id,
    code: `PMT${id.slice(-7)}`,
    eventId: targetEventId,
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
