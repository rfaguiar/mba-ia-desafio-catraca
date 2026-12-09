import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for ticket probes');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const publishedEventId = '00000000-0000-4000-8000-000000001501';
const draftEventId = '00000000-0000-4000-8000-000000001502';
const concurrencyEventIds = [
  '00000000-0000-4000-8000-000000001503',
  '00000000-0000-4000-8000-000000001504',
] as const;
const fixtureEventIds = [
  publishedEventId,
  draftEventId,
  ...concurrencyEventIds,
] as const;

beforeAll(cleanup);

afterAll(async () => {
  try {
    await cleanup();
  } finally {
    await prisma.$disconnect();
  }
});

test('exercises partner reservation and sanitized observation probes', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.createMany({
    data: [
      {
        id: publishedEventId,
        ownerId: owner.id,
        name: 'Probe parceiro F04',
        startsAt: new Date(Date.now() + 86_400_000),
        location: 'Online',
        capacity: 1,
        occupiedSeats: 0,
        priceCents: 10_000,
        status: 'published',
      },
      {
        id: draftEventId,
        ownerId: owner.id,
        name: 'Probe rascunho F04',
        startsAt: new Date(Date.now() + 86_400_000),
        location: 'Online',
        capacity: 1,
        occupiedSeats: 0,
        priceCents: 10_000,
        status: 'draft',
      },
    ],
  });

  const accepted = await reserve({
    eventId: publishedEventId,
    buyerEmail: 'Carga@Example.com',
    cardNumber: '4000000000000001',
    participantId: owner.id,
  });
  expect(accepted.status).toBe(202);
  const ticket = await accepted.json() as { ticketId: string };
  expect(ticket).toMatchObject({
    eventId: publishedEventId,
    status: 'pending',
  });
  const [persisted, job] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: ticket.ticketId } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: ticket.ticketId },
    }),
  ]);
  expect(persisted).toMatchObject({
    participantId: null,
    buyerEmail: 'carga@example.com',
    channel: 'partner',
  });
  expect(job.payload).toEqual({ cardSuffix: '0001' });
  await prisma.foundationJob.update({
    where: { id: job.id },
    data: { availableAt: new Date(Date.now() + 86_400_000) },
  });

  const observation = await fetch(
    `${backendBaseUrl}/api/f04/tickets/${ticket.ticketId}`,
  );
  expect(observation.status).toBe(200);
  const summary = await observation.json();
  expect(summary).toEqual(ticket);
  expect(summary).not.toHaveProperty('participantId');
  expect(summary).not.toHaveProperty('buyerEmail');
  expect(summary).not.toHaveProperty('cardSuffix');
  expect(summary).not.toHaveProperty('jobId');

  const invalid = await reserve({
    eventId: 'missing',
    buyerEmail: 'invalid',
    cardNumber: '40000000000001',
  });
  const soldOut = await reserve({
    eventId: publishedEventId,
    buyerEmail: 'second@example.com',
    cardNumber: '4000000000000004',
  });
  const unavailable = await reserve({
    eventId: draftEventId,
    buyerEmail: 'draft@example.com',
    cardNumber: '4000000000000001',
  });
  expect(invalid.status).toBe(422);
  expect(await invalid.json()).toMatchObject({ error: 'invalid_request' });
  expect(soldOut.status).toBe(409);
  expect(await soldOut.json()).toEqual({ error: 'sold_out' });
  expect(unavailable.status).toBe(404);
  expect(await unavailable.json()).toEqual({
    error: 'event_not_available',
  });
  await expect(prisma.ticket.count({
    where: { eventId: draftEventId },
  })).resolves.toBe(0);
  await expect(prisma.ticket.count({
    where: { eventId: publishedEventId },
  })).resolves.toBe(1);
  await expect(prisma.user.count({
    where: { email: 'carga@example.com' },
  })).resolves.toBe(0);
});

test('serializes two concurrent probe rounds at five seats', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.createMany({
    data: concurrencyEventIds.map((id, index) => ({
      id,
      ownerId: owner.id,
      name: `Concorrência probe F04 ${index + 1}`,
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 5,
      occupiedSeats: 0,
      priceCents: 10_000,
      status: 'published',
    })),
  });

  for (const eventId of concurrencyEventIds) {
    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, index) =>
        reserve({
          eventId,
          buyerEmail: `carga-${index}@example.com`,
          cardNumber: '4000000000000004',
        }),
      ),
    );
    const accepted = responses.filter((response) => response.status === 202);
    const conflicts = responses.filter((response) => response.status === 409);
    expect(accepted).toHaveLength(5);
    expect(conflicts).toHaveLength(25);
    await Promise.all(
      accepted.map(async (response) => {
        await response.json();
      }),
    );
    for (const response of conflicts) {
      expect(await response.json()).toEqual({ error: 'sold_out' });
    }
    const [event, tickets, jobs] = await Promise.all([
      prisma.event.findUniqueOrThrow({ where: { id: eventId } }),
      prisma.ticket.count({ where: { eventId } }),
      prisma.foundationJob.count({ where: { ticket: { eventId } } }),
    ]);
    expect(event.occupiedSeats).toBe(5);
    expect(tickets).toBe(5);
    expect(jobs).toBe(5);
  }
}, 30_000);

async function cleanup(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId: { in: [...fixtureEventIds] } } },
  });
  await prisma.ticket.deleteMany({
    where: { eventId: { in: [...fixtureEventIds] } },
  });
  await prisma.event.deleteMany({
    where: { id: { in: [...fixtureEventIds] } },
  });
}

function reserve(body: Record<string, unknown>): Promise<Response> {
  return fetch(`${backendBaseUrl}/api/f04/reservations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
