import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for ticket API');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const publishedEventId = '00000000-0000-4000-8000-000000001401';
const draftEventId = '00000000-0000-4000-8000-000000001402';
const soldOutEventId = '00000000-0000-4000-8000-000000001404';
const createdTicketIds = new Set<string>();
const issuedCookies = new Set<string>();

describe('ticket purchase API', () => {
  beforeAll(async () => {
    await cleanupFixtureEvents();
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-a@catraca.local' },
    });
    await prisma.event.createMany({
      data: [
        {
          id: publishedEventId,
          ownerId: owner.id,
          name: 'Compra HTTP F04',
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
          name: 'Rascunho HTTP F04',
          startsAt: new Date(Date.now() + 86_400_000),
          location: 'Online',
          capacity: 1,
          occupiedSeats: 0,
          priceCents: 10_000,
          status: 'draft',
        },
        {
          id: soldOutEventId,
          ownerId: owner.id,
          name: 'Esgotado HTTP F04',
          startsAt: new Date(Date.now() + 86_400_000),
          location: 'Online',
          capacity: 1,
          occupiedSeats: 0,
          priceCents: 10_000,
          status: 'published',
        },
      ],
    });
  });

  afterAll(async () => {
    const cleanupErrors: unknown[] = [];
    try {
      await prisma.foundationJob.deleteMany({
        where: { ticket: { id: { in: [...createdTicketIds] } } },
      });
      await prisma.ticket.deleteMany({
        where: { id: { in: [...createdTicketIds] } },
      });
      await prisma.event.deleteMany({
        where: {
          id: {
            in: [publishedEventId, draftEventId, soldOutEventId],
          },
        },
      });
      for (const cookie of issuedCookies) {
        const response = await fetch(`${backendBaseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: { cookie, origin: webBaseUrl },
        });
        if (response.status !== 204) {
          cleanupErrors.push(
            new Error(`Logout cleanup returned ${response.status}`),
          );
        }
      }
    } catch (error) {
      cleanupErrors.push(error);
    } finally {
      await prisma.$disconnect();
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Ticket API cleanup failed');
    }
  });

  test('commits a participant ticket and job before the 202 response', async () => {
    const participant = await prisma.user.findUniqueOrThrow({
      where: { email: 'participant@catraca.local' },
    });
    const cookie = await login();

    const accepted = await purchase(
      cookie,
      publishedEventId,
      '4000000000000001',
      {
        participantId: '00000000-0000-4000-8000-000000009999',
      },
    );

    expect(accepted.status).toBe(202);
    const body = await accepted.json() as {
      ticketId: string;
      eventId: string;
      status: string;
      priceCents: number;
    };
    createdTicketIds.add(body.ticketId);
    expect(body).toMatchObject({
      eventId: publishedEventId,
      status: 'pending',
      priceCents: 10_000,
    });
    expect(body).not.toHaveProperty('participantId');
    expect(body).not.toHaveProperty('buyerEmail');
    expect(JSON.stringify(body)).not.toContain('4000000000000001');
    const [ticket, job, event] = await Promise.all([
      prisma.ticket.findUniqueOrThrow({ where: { id: body.ticketId } }),
      prisma.foundationJob.findFirstOrThrow({
        where: { ticketId: body.ticketId },
      }),
      prisma.event.findUniqueOrThrow({ where: { id: publishedEventId } }),
    ]);
    expect(ticket).toMatchObject({
      participantId: participant.id,
      buyerEmail: null,
      channel: 'web',
      status: 'pending',
    });
    expect(job).toMatchObject({
      ticketId: body.ticketId,
      kind: 'process_payment',
      payload: { cardSuffix: '0001' },
    });
    expect(event.occupiedSeats).toBe(1);

    await prisma.foundationJob.update({
      where: { id: job.id },
      data: { availableAt: new Date(Date.now() + 86_400_000) },
    });
  });

  test('returns exact sold out and unavailable errors without partial state', async () => {
    const cookie = await login();
    const first = await purchase(
      cookie,
      soldOutEventId,
      '4000000000000001',
    );
    expect(first.status).toBe(202);
    const firstBody = await first.json() as { ticketId: string };
    createdTicketIds.add(firstBody.ticketId);
    const countsBefore = await Promise.all([
      prisma.ticket.count({ where: { eventId: soldOutEventId } }),
      prisma.foundationJob.count({
        where: { ticket: { eventId: soldOutEventId } },
      }),
    ]);

    const soldOut = await purchase(
      cookie,
      soldOutEventId,
      '4000000000000004',
    );
    const unavailable = await purchase(
      cookie,
      draftEventId,
      '4000000000000001',
    );

    expect(soldOut.status).toBe(409);
    expect(await soldOut.json()).toEqual({ error: 'sold_out' });
    expect(unavailable.status).toBe(404);
    expect(await unavailable.json()).toEqual({ error: 'event_not_available' });
    await expect(Promise.all([
      prisma.ticket.count({ where: { eventId: soldOutEventId } }),
      prisma.foundationJob.count({
        where: { ticket: { eventId: soldOutEventId } },
      }),
    ])).resolves.toEqual(countsBefore);
    await expect(prisma.ticket.count({
      where: { eventId: draftEventId },
    })).resolves.toBe(0);
  });
});

async function cleanupFixtureEvents(): Promise<void> {
  const eventIds = [publishedEventId, draftEventId, soldOutEventId];
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId: { in: eventIds } } },
  });
  await prisma.ticket.deleteMany({
    where: { eventId: { in: eventIds } },
  });
  await prisma.event.deleteMany({
    where: { id: { in: eventIds } },
  });
}

async function login(): Promise<string> {
  const response = await fetch(`${backendBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({
      email: 'participant@catraca.local',
      password: 'Catraca123!',
    }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('Login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}

function purchase(
  cookie: string,
  eventId: string,
  cardNumber: string,
  extra: Record<string, unknown> = {},
): Promise<Response> {
  return fetch(`${backendBaseUrl}/api/events/${eventId}/purchases`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({ cardNumber, ...extra }),
  });
}
