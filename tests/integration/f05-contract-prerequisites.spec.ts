import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { runSeed } from './helpers/run-seed.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for F05 contract prerequisites');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000000102';
const participantAEmail = 'participant-a@catraca.local';
const participantBEmail = 'participant-b@catraca.local';
const ticketAPendingId = '00000000-0000-4000-8000-000000000301';
const ticketAConfirmedId = '00000000-0000-4000-8000-000000000302';
const ticketBPrivateId = '00000000-0000-4000-8000-000000000303';
const issuedCookies = new Set<string>();

beforeAll(async () => {
  await settleCanonicalJob();
  await runSeed({ resetF05Fixtures: true });
});

afterAll(async () => {
  const cleanupErrors: unknown[] = [];
  for (const cookie of issuedCookies) {
    try {
      const response = await fetch(`${backendBaseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { cookie, origin: webBaseUrl },
      });
      if (response.status !== 204) {
        cleanupErrors.push(
          new Error(`F05 logout cleanup returned ${response.status}`),
        );
      }
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  try {
    await runSeed({ resetF05Fixtures: true });
  } catch (error) {
    cleanupErrors.push(error);
  }
  try {
    await prisma.$disconnect();
  } catch (error) {
    cleanupErrors.push(error);
  }
  if (cleanupErrors.length > 0) {
    throw new AggregateError(cleanupErrors, 'F05 prerequisite cleanup failed');
  }
});

test('seeds canonical F05 participant ownership fixtures', async () => {
  const [participantA, participantB] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: participantAEmail } }),
    prisma.user.findUniqueOrThrow({ where: { email: participantBEmail } }),
  ]);
  expect(participantA.role).toBe('participant');
  expect(participantB.role).toBe('participant');

  const [ticketAPending, ticketAConfirmed, ticketBPrivate] =
    await Promise.all([
      prisma.ticket.findUniqueOrThrow({ where: { id: ticketAPendingId } }),
      prisma.ticket.findUniqueOrThrow({ where: { id: ticketAConfirmedId } }),
      prisma.ticket.findUniqueOrThrow({ where: { id: ticketBPrivateId } }),
    ]);

  expect(ticketAPending).toMatchObject({
    eventId,
    participantId: participantA.id,
    channel: 'web',
    priceCents: 10_000,
  });
  expect(ticketAPending.status).toBe('pending');
  expect(ticketAConfirmed).toMatchObject({
    eventId,
    participantId: participantA.id,
    channel: 'web',
    status: 'confirmed',
    priceCents: 10_000,
  });
  expect(ticketBPrivate).toMatchObject({
    eventId,
    participantId: participantB.id,
    channel: 'web',
    status: 'confirmed',
    priceCents: 10_000,
  });
  expect(
    new Set([
      ticketAPending.code,
      ticketAConfirmed.code,
      ticketBPrivate.code,
    ]).size,
  ).toBe(3);
});

test('keeps the canonical pending fixture bound to an eligible 0001 job', async () => {
  const job = await prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: ticketAPendingId },
  });

  expect(job.kind).toBe('process_payment');
  expect(job.payload).toEqual({ cardSuffix: '0001' });
  expect(['pending', 'processing']).toContain(job.status);
  expect(job.availableAt.getTime()).toBeLessThanOrEqual(Date.now());
  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketAPendingId },
  });
  expect(ticket.status).toBe('pending');
});

test('authenticates both canonical participants with active sessions', async () => {
  for (const email of [participantAEmail, participantBEmail]) {
    const response = await fetch(`${backendBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: webBaseUrl,
      },
      body: JSON.stringify({ email, password: 'Catraca123!' }),
    });
    expect(response.status).toBe(200);

    const cookie = response.headers.get('set-cookie')?.split(';', 1)[0] ?? '';
    expect(cookie).toMatch(/^catraca_session=/u);
    issuedCookies.add(cookie);

    await expect(
      fetch(`${backendBaseUrl}/api/auth/session`, {
        headers: { cookie },
      }),
    ).resolves.toMatchObject({ status: 200 });
  }
});

test('processes the canonical 0001 job from the seeded state', async () => {
  await waitForCanonicalConfirmation();
  const completed = await f05FixtureSnapshot();
  await runSeed();
  await expect(f05FixtureSnapshot()).resolves.toEqual(completed);
  expect(config.gatewayShortDelayMs).toBeUndefined();
  expect(config.gatewayLongDelayMs).toBeUndefined();
});

async function waitForCanonicalConfirmation() {
  await vi.waitFor(
    async () => {
      const [ticket, job] = await Promise.all([
        prisma.ticket.findUniqueOrThrow({
          where: { id: ticketAPendingId },
        }),
        prisma.foundationJob.findFirstOrThrow({
          where: { ticketId: ticketAPendingId },
        }),
      ]);
      expect(ticket.status).toBe('confirmed');
      expect(job.status).toBe('completed');
      expect(job.gatewayCompletedAt).not.toBeNull();
    },
    { timeout: 6_000, interval: 100 },
  );
  return prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: ticketAPendingId },
  });
}

async function settleCanonicalJob(): Promise<void> {
  const existing = await prisma.foundationJob.findFirst({
    where: { ticketId: ticketAPendingId },
  });
  if (existing && existing.status !== 'completed') {
    await waitForCanonicalConfirmation();
  }
}

async function f05FixtureSnapshot() {
  const [ticket, job] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: ticketAPendingId } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: ticketAPendingId },
    }),
  ]);
  return { ticket, job };
}
