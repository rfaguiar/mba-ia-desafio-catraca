import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for participant tickets API');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000002101';
const participantBId = '00000000-0000-4000-8000-000000002102';
const ticketIds = [
  '00000000-0000-4000-8000-000000002111',
  '00000000-0000-4000-8000-000000002112',
  '00000000-0000-4000-8000-000000002113',
  '00000000-0000-4000-8000-000000002114',
] as const;
const issuedCookies = new Set<string>();

describe('participant ticket isolation API', () => {
  beforeAll(async () => {
    const [owner, participantA] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { email: 'organizer-a@catraca.local' },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: 'participant@catraca.local' },
      }),
    ]);
    await cleanup();
    await prisma.user.create({
      data: {
        id: participantBId,
        email: 'f05-participant-b@catraca.local',
        name: 'Participante F05 B',
        passwordHash: participantA.passwordHash,
        role: 'participant',
      },
    });
    await prisma.event.create({
      data: {
        id: eventId,
        ownerId: owner.id,
        name: 'Ingressos privados F05',
        startsAt: new Date('2027-03-20T21:00:00.000Z'),
        location: 'Teatro Isolado',
        capacity: 10,
        occupiedSeats: 0,
        priceCents: 10_000,
        status: 'published',
      },
    });
    await prisma.ticket.createMany({
      data: [
        ticket('F05LIST01', ticketIds[0], participantA.id, '2027-03-10T18:00:00.000Z'),
        ticket('F05LIST02', ticketIds[1], participantA.id, '2027-03-09T18:00:00.000Z'),
        ticket('F05BONLY1', ticketIds[2], participantBId, '2027-03-11T18:00:00.000Z'),
        {
          id: ticketIds[3],
          eventId,
          participantId: null,
          channel: 'partner',
          buyerEmail: 'partner-f05@catraca.local',
          priceCents: 10_000,
          code: 'F05PARNR1',
          status: 'confirmed',
          createdAt: new Date('2027-03-12T18:00:00.000Z'),
        },
      ],
    });
  });

  afterAll(async () => {
    const cleanupErrors: unknown[] = [];
    try {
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
    }
    try {
      await cleanup();
    } catch (error) {
      cleanupErrors.push(error);
    } finally {
      await prisma.$disconnect();
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Participant ticket cleanup failed');
    }
  });

  test('isolates participant A by authenticated ownership and channel', async () => {
    const cookie = await login('participant@catraca.local');

    const response = await listTickets(
      cookie,
      `?participantId=${participantBId}`,
    );

    expect(response.status).toBe(200);
    const body = await response.json() as {
      tickets: Array<{ ticketId: string; code: string }>;
    };
    expect(body.tickets.map(({ ticketId }) => ticketId)).toEqual(
      expect.arrayContaining([
        ticketIds[0],
        ticketIds[1],
      ]),
    );
    expect(body.tickets.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['F05LIST01', 'F05LIST02']),
    );
    expect(
      body.tickets
        .filter(({ ticketId }) =>
          ticketId === ticketIds[0] || ticketId === ticketIds[1],
        )
        .map(({ ticketId }) => ticketId),
    ).toEqual([ticketIds[0], ticketIds[1]]);
    expect(JSON.stringify(body)).not.toMatch(
      /F05BONLY1|F05PARNR1|participantId|buyerEmail|cardSuffix|jobId|ownerId|occupiedSeats/,
    );
  });

  test('returns only participant B tickets for a separate session', async () => {
    const cookie = await login('f05-participant-b@catraca.local');

    const response = await listTickets(cookie);

    expect(response.status).toBe(200);
    const body = await response.json() as {
      tickets: Array<{ ticketId: string; code: string }>;
    };
    expect(body.tickets).toEqual([
      expect.objectContaining({
        ticketId: ticketIds[2],
        code: 'F05BONLY1',
      }),
    ]);
    expect(JSON.stringify(body)).not.toMatch(/F05LIST01|F05LIST02|F05PARNR1/);
  });

  test('keeps visitors and organizers from observing account tickets', async () => {
    const visitor = await listTickets();
    const organizerCookie = await login('organizer-a@catraca.local');
    const organizer = await listTickets(organizerCookie);
    const visitorBody = await visitor.json();
    const organizerBody = await organizer.json();

    expect(visitor.status).toBe(401);
    expect(visitorBody).toEqual({ error: 'unauthenticated' });
    expect(organizer.status).toBe(403);
    expect(organizerBody).toEqual({ error: 'forbidden' });
    expect(JSON.stringify(visitorBody)).not.toMatch(
      /F05LIST|F05BONLY|F05PARNR/,
    );
    expect(JSON.stringify(organizerBody)).not.toMatch(
      /F05LIST|F05BONLY|F05PARNR/,
    );
  });
});

function ticket(
  code: string,
  id: string,
  participantId: string,
  createdAt: string,
) {
  return {
    id,
    eventId,
    participantId,
    channel: 'web',
    buyerEmail: null,
    priceCents: 10_000,
    code,
    status: 'confirmed',
    createdAt: new Date(createdAt),
  };
}

async function cleanup(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId } },
  });
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.session.deleteMany({ where: { userId: participantBId } });
  await prisma.user.deleteMany({ where: { id: participantBId } });
}

async function login(email: string): Promise<string> {
  const response = await fetch(`${backendBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({ email, password: 'Catraca123!' }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('Login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}

function listTickets(cookie?: string, search = ''): Promise<Response> {
  return fetch(`${backendBaseUrl}/api/me/tickets${search}`, {
    headers: cookie ? { cookie } : undefined,
  });
}
