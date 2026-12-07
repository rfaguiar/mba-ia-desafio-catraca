import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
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

afterAll(async () => {
  await prisma.foundationJob.deleteMany({ where: { id: { in: [...jobIds] } } });
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  await prisma.$disconnect();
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
  const now = new Date('2098-01-02T00:00:00.000Z');
  await createPaymentJob(ticketIds[0], jobIds[0], {
    status: 'processing',
    lockedAt: new Date(now.getTime() + 60_000),
    leaseExpiresAt: new Date(now.getTime() - 1),
  });
  const repository = new JobPrismaRepository(prisma, 60_000, true);

  const claimed = await repository.claimForPaymentTicket(
    now,
    ticketIds[0],
  );

  expect(claimed?.id).toBe(jobIds[0]);
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[0] },
  })).resolves.toMatchObject({
    attempts: 1,
    status: 'processing',
    lockedAt: now,
    leaseExpiresAt: new Date(now.getTime() + 60_000),
  });

  await repository.complete(jobIds[0], 1, now);
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[0] },
  })).resolves.toMatchObject({
    status: 'completed',
    lockedAt: null,
    leaseExpiresAt: null,
  });
});

test('recovers legacy locked jobs and clears the lease on retry', async () => {
  const now = new Date('2098-01-02T00:00:00.000Z');
  await createPaymentJob(ticketIds[1], jobIds[1], {
    status: 'processing',
    lockedAt: new Date(now.getTime() - 120_000),
    leaseExpiresAt: null,
  });
  const repository = new JobPrismaRepository(prisma, 60_000, true);
  const retryAt = new Date(now.getTime() + 5_000);

  const claimed = await repository.claimForPaymentTicket(
    now,
    ticketIds[1],
  );
  expect(claimed?.id).toBe(jobIds[1]);

  await repository.fail(jobIds[1], 1, 'temporary failure', retryAt);
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[1] },
  })).resolves.toMatchObject({
    status: 'pending',
    availableAt: retryAt,
    lockedAt: null,
    leaseExpiresAt: null,
    lastError: 'temporary failure',
  });
});

test('claims independent payment jobs without serial lock contention', async () => {
  const now = new Date('2098-01-02T00:00:00.000Z');
  for (const [index, jobId] of [jobIds[3], jobIds[4]].entries()) {
    await createPaymentJob(ticketIds[index + 3], jobId, {
      availableAt: new Date('2098-01-01T00:00:00.000Z'),
    });
  }
  const repository = new JobPrismaRepository(prisma, 60_000, true);

  const claimed = await Promise.all([
    repository.claimForPaymentTicket(now, ticketIds[3]),
    repository.claimForPaymentTicket(now, ticketIds[4]),
  ]);

  expect(new Set(claimed.map((job) => job?.id))).toEqual(
    new Set([jobIds[3], jobIds[4]]),
  );
  for (const job of claimed) {
    if (!job) throw new Error('Expected a concurrent payment job claim');
    await repository.complete(job.id, job.attempts, now);
  }
});

async function createPaymentJob(
  ticketId: string,
  jobId: string,
  overrides: {
    availableAt?: Date;
    status?: 'pending' | 'processing';
    lockedAt?: Date | null;
    leaseExpiresAt?: Date | null;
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
      payload: { cardSuffix: ticketId.slice(-4) },
      ticketId,
      status: overrides.status ?? 'pending',
      availableAt: overrides.availableAt ?? new Date('2098-01-01T00:00:00.000Z'),
      lockedAt: overrides.lockedAt,
      leaseExpiresAt: overrides.leaseExpiresAt,
    },
  });
}
