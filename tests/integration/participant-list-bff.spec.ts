import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for participant list BFF');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000002201';
const ticketId = '00000000-0000-4000-8000-000000002202';
const issuedCookies = new Set<string>();

describe('participant ticket list BFF', () => {
  beforeAll(async () => {
    const [owner, participant] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { email: 'organizer-a@catraca.local' },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: 'participant@catraca.local' },
      }),
    ]);
    await cleanup();
    await prisma.event.create({
      data: {
        id: eventId,
        ownerId: owner.id,
        name: 'Listagem BFF F05',
        startsAt: new Date('2027-04-20T21:00:00.000Z'),
        location: 'Sala BFF',
        capacity: 2,
        occupiedSeats: 0,
        priceCents: 12_000,
        status: 'published',
      },
    });
    await prisma.ticket.create({
      data: {
        id: ticketId,
        eventId,
        participantId: participant.id,
        channel: 'web',
        buyerEmail: null,
        priceCents: 12_000,
        code: 'F05BFF001',
        status: 'confirmed',
        createdAt: new Date('2027-04-10T18:00:00.000Z'),
      },
    });
  });

  afterAll(async () => {
    try {
      for (const cookie of issuedCookies) {
        await fetch(`${webBaseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: { cookie, origin: webBaseUrl },
        });
      }
    } finally {
      try {
        await cleanup();
      } finally {
        await prisma.$disconnect();
      }
    }
  });

  test('preserves 401 without rendering a ticket collection', async () => {
    const response = await fetch(`${webBaseUrl}/api/me/tickets`);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'unauthenticated' });
  });

  test('forwards cookie, status and sanitized list without exposing Fastify', async () => {
    const cookie = await login();

    const response = await fetch(`${webBaseUrl}/api/me/tickets`, {
      headers: { cookie },
    });

    expect(response.status).toBe(200);
    const bodyText = await response.text();
    const body = JSON.parse(bodyText) as {
      tickets: Array<{
        ticketId: string;
        code: string;
        status: string;
        priceCents: number;
        createdAt: string;
        event: {
          id: string;
          name: string;
          startsAt: string;
          location: string;
        };
      }>;
    };
    expect(Array.isArray(body.tickets)).toBe(true);
    expect(body.tickets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ticketId,
          code: 'F05BFF001',
          event: expect.objectContaining({
            id: eventId,
            name: 'Listagem BFF F05',
          }),
        }),
      ]),
    );
    expect(body.tickets.every((ticket) =>
      typeof ticket.ticketId === 'string' &&
      typeof ticket.code === 'string' &&
      typeof ticket.status === 'string' &&
      typeof ticket.priceCents === 'number' &&
      typeof ticket.createdAt === 'string' &&
      typeof ticket.event.id === 'string' &&
      typeof ticket.event.name === 'string' &&
      typeof ticket.event.startsAt === 'string' &&
      typeof ticket.event.location === 'string',
    )).toBe(true);
    expect(bodyText).not.toContain(backendBaseUrl);
    expect(bodyText).not.toMatch(
      /participantId|buyerEmail|cardSuffix|jobId|ownerId|occupiedSeats/,
    );
    expect(response.headers.get('location')).toBeNull();
  });
});

async function cleanup(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticketId },
  });
  await prisma.ticket.deleteMany({ where: { id: ticketId } });
  await prisma.event.deleteMany({ where: { id: eventId } });
}

async function login(): Promise<string> {
  const response = await fetch(`${webBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      origin: webBaseUrl,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      email: 'participant@catraca.local',
      password: 'Catraca123!',
    }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('BFF login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}
