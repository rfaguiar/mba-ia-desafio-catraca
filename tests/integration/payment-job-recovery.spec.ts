import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { JobPrismaRepository } from '../../apps/backend/src/infra/repository/foundation/job.prisma.repository.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const jobIds = [
  '00000000-0000-4000-8000-000000000711',
  '00000000-0000-4000-8000-000000000712',
] as const;

afterAll(async () => {
  await prisma.foundationJob.deleteMany({ where: { id: { in: [...jobIds] } } });
  await prisma.$disconnect();
});

test('reclaims an expired lease and clears it on completion', async () => {
  const now = new Date();
  await prisma.foundationJob.create({
    data: {
      id: jobIds[0],
      kind: 'foundation_recovery_test',
      payload: {},
      status: 'processing',
      availableAt: new Date('2020-01-01T00:00:00.000Z'),
      lockedAt: new Date(now.getTime() + 60_000),
      leaseExpiresAt: new Date(now.getTime() - 1),
    },
  });
  const repository = new JobPrismaRepository(prisma, 60_000);

  const claimed = await repository.claimNext(now);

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
  const now = new Date();
  await prisma.foundationJob.create({
    data: {
      id: jobIds[1],
      kind: 'foundation_recovery_test',
      payload: {},
      status: 'processing',
      availableAt: new Date('2020-01-01T00:00:00.000Z'),
      lockedAt: new Date(now.getTime() - 120_000),
      leaseExpiresAt: null,
    },
  });
  const repository = new JobPrismaRepository(prisma, 60_000);
  const retryAt = new Date(now.getTime() + 5_000);

  const claimed = await repository.claimNext(now);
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
