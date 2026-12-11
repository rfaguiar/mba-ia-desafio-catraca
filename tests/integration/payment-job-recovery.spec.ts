import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test, vi } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { JobPrismaRepository } from '../../apps/backend/src/infra/repository/foundation/job.prisma.repository.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const ticketIds = [
  '00000000-0000-4000-8000-000000000721',
  '00000000-0000-4000-8000-000000000722',
  '00000000-0000-4000-8000-000000000723',
  '00000000-0000-4000-8000-000000000724',
  '00000000-0000-4000-8000-000000000725',
] as const;
const jobIds = [
  '00000000-0000-4000-8000-000000000711',
  '00000000-0000-4000-8000-000000000712',
  '00000000-0000-4000-8000-000000000713',
  '00000000-0000-4000-8000-000000000714',
  '00000000-0000-4000-8000-000000000715',
] as const;
const terminalJobId = '00000000-0000-4000-8000-000000000716';
const terminalTicketId = '00000000-0000-4000-8000-000000000726';
const workerWait = { timeout: 10_000, interval: 50 };

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { id: { in: [...jobIds, terminalJobId] } },
  });
  await prisma.ticket.deleteMany({
    where: { id: { in: [...ticketIds, terminalTicketId] } },
  });
  await prisma.$disconnect();
});

test('completion is idempotent after cancellation already completed the job', async () => {
  const completedAt = new Date('2027-01-10T18:00:04.000Z');
  await prisma.ticket.create({
    data: {
      id: terminalTicketId,
      eventId: '00000000-0000-4000-8000-000000000101',
      channel: 'partner',
      buyerEmail: 'terminal-job@example.com',
      priceCents: 10000,
      code: 'REC7260000',
      status: 'cancelled',
    },
  });
  await prisma.foundationJob.create({
    data: {
      id: terminalJobId,
      kind: 'process_payment',
      payload: { cardSuffix: '0003' },
      ticketId: terminalTicketId,
      status: 'completed',
      attempts: 1,
      completedAt,
    },
  });
  const repository = new JobPrismaRepository(prisma, 60_000);

  await expect(repository.complete(
    terminalJobId,
    1,
    new Date('2027-01-10T18:00:35.000Z'),
    new Date('2027-01-10T18:00:35.000Z'),
  )).resolves.toBeUndefined();
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: terminalJobId },
  })).resolves.toMatchObject({
    status: 'completed',
    attempts: 1,
    completedAt,
    gatewayCompletedAt: new Date('2027-01-10T18:00:35.000Z'),
  });
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: terminalTicketId },
  })).resolves.toMatchObject({ status: 'cancelled' });
});

test('legacy worker does not claim process payment jobs', async () => {
  const now = new Date('2098-01-02T00:00:00.000Z');
  await createPaymentJob(ticketIds[2], jobIds[2], {
    availableAt: new Date('2098-01-01T00:00:00.000Z'),
  });
  const repository = new JobPrismaRepository(prisma, 60_000);

  const claimedLegacy = await repository.claimNext(now);
  if (claimedLegacy) {
    expect(claimedLegacy.kind).not.toBe('process_payment');
    await repository.complete(
      claimedLegacy.id,
      claimedLegacy.attempts,
      now,
    );
  }
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[2] },
  })).resolves.toMatchObject({
    attempts: 0,
    status: 'pending',
    lockedAt: null,
    leaseExpiresAt: null,
  });
  await prisma.foundationJob.delete({ where: { id: jobIds[2] } });
});

test('reclaims an expired lease and clears it on completion', async () => {
  const now = new Date();
  await createPaymentJob(ticketIds[0], jobIds[0], {
    availableAt: now,
    status: 'processing',
    lockedAt: new Date(now.getTime() - 60_000),
    leaseExpiresAt: new Date(now.getTime() - 1),
  });

  await vi.waitFor(async () => {
    await expect(prisma.foundationJob.findUniqueOrThrow({
      where: { id: jobIds[0] },
    })).resolves.toMatchObject({
      status: 'completed',
      lockedAt: null,
      leaseExpiresAt: null,
      gatewayCompletedAt: expect.any(Date),
    });
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: ticketIds[0] },
    })).resolves.toMatchObject({ status: 'confirmed' });
  }, workerWait);
}, 15_000);

test('recovers legacy locked jobs and clears the lease on retry', async () => {
  const now = new Date();
  await createPaymentJob(ticketIds[1], jobIds[1], {
    availableAt: now,
    status: 'processing',
    lockedAt: new Date(now.getTime() - 360_000),
    leaseExpiresAt: null,
    payload: { cardSuffix: 'invalid' },
  });

  await vi.waitFor(async () => {
    const job = await prisma.foundationJob.findUniqueOrThrow({
      where: { id: jobIds[1] },
    });
    expect(job.status).toBe('pending');
    expect(job.attempts).toBeGreaterThanOrEqual(1);
    expect(job.lockedAt).toBeNull();
    expect(job.leaseExpiresAt).toBeNull();
    expect(job.lastError).toBe(
      'Ticket payment job requires only a card suffix',
    );
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: ticketIds[1] },
    })).resolves.toMatchObject({ status: 'pending' });
  }, workerWait);
}, 15_000);

test('runtime workers process independent payment jobs', async () => {
  const now = new Date();
  for (const [index, jobId] of [jobIds[3], jobIds[4]].entries()) {
    await createPaymentJob(ticketIds[index + 3], jobId, {
      availableAt: now,
    });
  }

  await vi.waitFor(async () => {
    const jobs = await prisma.foundationJob.findMany({
      where: { id: { in: [jobIds[3], jobIds[4]] } },
    });
    expect(jobs).toHaveLength(2);
    expect(jobs.every((job) => job.status === 'completed')).toBe(true);
  }, workerWait);
  for (const ticketId of [ticketIds[3], ticketIds[4]]) {
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: ticketId },
    })).resolves.toMatchObject({ status: 'confirmed' });
  }
}, 15_000);

async function createPaymentJob(
  ticketId: string,
  jobId: string,
  overrides: {
    availableAt?: Date;
    status?: 'pending' | 'processing';
    lockedAt?: Date | null;
    leaseExpiresAt?: Date | null;
    payload?: { cardSuffix: string };
  },
): Promise<void> {
  await prisma.ticket.create({
    data: {
      id: ticketId,
      eventId: '00000000-0000-4000-8000-000000000101',
      channel: 'partner',
      buyerEmail: `${ticketId.slice(-4)}@example.com`,
      priceCents: 10000,
      code: `REC${ticketId.slice(-7)}`,
    },
  });
  await prisma.foundationJob.create({
    data: {
      id: jobId,
      kind: 'process_payment',
      payload: overrides.payload ?? { cardSuffix: '0001' },
      ticketId,
      status: overrides.status ?? 'pending',
      availableAt: overrides.availableAt ?? new Date('2098-01-01T00:00:00.000Z'),
      lockedAt: overrides.lockedAt,
      leaseExpiresAt: overrides.leaseExpiresAt,
    },
  });
}
