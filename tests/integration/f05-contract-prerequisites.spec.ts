import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { runSeed } from './helpers/run-seed.js';

const databaseUrl = process.env['DATABASE_URL'];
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

beforeAll(async () => {
  await runSeed({ resetF05Fixtures: true });
});

afterAll(async () => {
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
