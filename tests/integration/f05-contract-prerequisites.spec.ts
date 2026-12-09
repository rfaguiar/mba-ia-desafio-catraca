import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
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
  await runSeed({ resetF05Fixtures: true });
});

afterAll(async () => {
  for (const cookie of issuedCookies) {
    await fetch(`${backendBaseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie, origin: webBaseUrl },
    });
  }
  await runSeed({ resetF05Fixtures: true });
  await prisma.$disconnect();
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

test('restores the same canonical fixture state on repeated resets', async () => {
  await runSeed({ resetF05Fixtures: true });
  await runSeed({ resetF05Fixtures: true });

  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketAPendingId },
  });
  const job = await prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: ticketAPendingId },
  });
  expect(ticket).toMatchObject({
    channel: 'web',
    code: 'F05-A-PENDING-0001',
    status: 'pending',
  });
  expect(job).toMatchObject({
    kind: 'process_payment',
    payload: { cardSuffix: '0001' },
  });
  expect(['pending', 'processing']).toContain(job.status);
});

test('processes the canonical 0001 job from the seeded state', async () => {
  await vi.waitFor(
    async () => {
      const ticket = await prisma.ticket.findUniqueOrThrow({
        where: { id: ticketAPendingId },
      });
      expect(ticket.status).toBe('confirmed');
    },
    { timeout: 5_000, interval: 100 },
  );
});
