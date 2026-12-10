import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { f06EventFixtures } from '../../apps/backend/prisma/f06-fixtures.js';
import {
  runSeed,
  testDatabaseUrl,
  testEnvironment,
} from './helpers/run-seed.js';

const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const partnerApiKey = testEnvironment('PARTNER_API_KEY');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
});
const eventHandles = [
  'partner-published-5',
  'partner-published-second-round',
] as const;
const deferTrigger = 'f06_concurrency_defer_payment_job';
const deferFunction = 'f06_defer_payment_job';

beforeAll(async () => {
  await runSeed({ resetF06Fixtures: true });
  await installWorkerDeferral();
});

afterAll(async () => {
  const cleanupErrors: unknown[] = [];
  try {
    await removeWorkerDeferral();
  } catch (error) {
    cleanupErrors.push(error);
  }
  try {
    await runSeed({ resetF06Fixtures: true });
  } catch (error) {
    cleanupErrors.push(error);
  } finally {
    try {
      await prisma.$disconnect();
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (cleanupErrors.length > 0) {
    throw new AggregateError(
      cleanupErrors,
      'Partner concurrency cleanup failed',
    );
  }
});

test('serializes two HTTP rounds of 30 purchases through F04', async () => {
  const usersBefore = await prisma.user.count();

  for (const handle of eventHandles) {
    const fixture = f06EventFixtures.find(
      (candidate) => candidate.handle === handle,
    );
    if (!fixture) throw new Error(`Missing concurrency fixture: ${handle}`);
    const results = await Promise.all(
      Array.from({ length: 30 }, async (_, index) => {
        const response = await fetch(
          `${backendBaseUrl}/api/partner/events/${fixture.id}/purchases`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-api-key': partnerApiKey,
            },
            body: JSON.stringify({
              buyerEmail: `${handle}-${index}@example.com`,
              cardNumber: '4000000000000004',
            }),
          },
        );
        return {
          status: response.status,
          body: await response.json() as Record<string, unknown>,
        };
      }),
    );
    const accepted = results.filter(({ status }) => status === 202);
    const rejected = results.filter(({ status }) => status === 409);

    expect(accepted).toHaveLength(5);
    expect(rejected).toHaveLength(25);
    for (const { body } of accepted) {
      expect(Object.keys(body).sort()).toEqual([
        'code',
        'status',
        'ticketId',
      ]);
      expect(body).toMatchObject({ status: 'pending' });
    }
    for (const { body } of rejected) {
      expect(body).toEqual({ error: 'sold_out' });
    }

    const ticketIds = accepted.map(
      ({ body }) => String(body.ticketId),
    );
    expect(new Set(ticketIds).size).toBe(5);
    const [tickets, jobs, persistedEvent] = await Promise.all([
      prisma.ticket.findMany({
        where: { eventId: fixture.id },
        select: { id: true, eventId: true, channel: true, participantId: true },
      }),
      prisma.foundationJob.findMany({
        where: { ticket: { eventId: fixture.id } },
        select: {
          ticketId: true,
          kind: true,
          payload: true,
          availableAt: true,
        },
      }),
      prisma.event.findUniqueOrThrow({ where: { id: fixture.id } }),
    ]);
    expect(tickets).toHaveLength(5);
    expect(tickets.map(({ id }) => id).sort()).toEqual(ticketIds.toSorted());
    expect(tickets.every(
      (ticket) =>
        ticket.eventId === fixture.id &&
        ticket.channel === 'partner' &&
        ticket.participantId === null,
    )).toBe(true);
    expect(jobs).toHaveLength(5);
    expect(jobs.map(({ ticketId }) => ticketId).sort()).toEqual(
      ticketIds.toSorted(),
    );
    expect(jobs.every(
      (job) =>
        job.kind === 'process_payment' &&
        (job.payload as { cardSuffix?: string }).cardSuffix === '0004' &&
        job.availableAt.getTime() ===
          new Date('9999-12-31T00:00:00.000Z').getTime(),
    )).toBe(true);
    expect(persistedEvent.occupiedSeats).toBe(5);
  }

  await expect(prisma.user.count()).resolves.toBe(usersBefore);
});

async function installWorkerDeferral(): Promise<void> {
  await removeWorkerDeferral();
  await prisma.$executeRawUnsafe(`
    CREATE FUNCTION "${deferFunction}"() RETURNS trigger AS $$
    BEGIN
      NEW."available_at" := '9999-12-31T00:00:00.000Z'::timestamptz;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "${deferTrigger}"
      BEFORE INSERT ON "foundation_jobs"
      FOR EACH ROW
      WHEN (NEW."kind" = 'process_payment')
      EXECUTE FUNCTION "${deferFunction}"()
  `);
}

async function removeWorkerDeferral(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS "${deferTrigger}" ON "foundation_jobs"`,
  );
  await prisma.$executeRawUnsafe(
    `DROP FUNCTION IF EXISTS "${deferFunction}"()`,
  );
}
