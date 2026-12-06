import { afterAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for event API');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const issuedCookies = new Set<string>();
const createdEventIds = new Set<string>();

describe('event creation and owner list API', () => {
  afterAll(async () => {
    try {
      if (createdEventIds.size > 0) {
        await prisma.event.deleteMany({
          where: { id: { in: [...createdEventIds] } },
        });
      }
      for (const cookie of issuedCookies) {
        await fetch(`${backendBaseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: { cookie, origin: webBaseUrl },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  test('persists valid creation and lists only events owned by the session', async () => {
    const organizerA = await login('organizer-a@catraca.local');
    const organizerB = await login('organizer-b@catraca.local');
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const owned = await createEvent(organizerA, {
      name: 'Evento integrado A',
      startsAt,
    });
    const foreign = await createEvent(organizerB, {
      name: 'Evento integrado B',
      startsAt,
    });

    const listing = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: organizerA },
    });

    expect(listing.status).toBe(200);
    const events = await listing.json() as Array<{ id: string }>;
    expect(events).toContainEqual(expect.objectContaining({ id: owned.id }));
    expect(events).not.toContainEqual(
      expect.objectContaining({ id: foreign.id }),
    );
    await expect(prisma.event.findUnique({
      where: { id: owned.id },
    })).resolves.toMatchObject({
      id: owned.id,
      status: 'draft',
      occupiedSeats: 0,
    });
  });

  test('enforces visitor, participant and origin boundaries', async () => {
    const participant = await login('participant@catraca.local');
    const visitor = await fetch(`${backendBaseUrl}/api/organizer/events`);
    const forbidden = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: participant },
    });
    const organizer = await login('organizer-a@catraca.local');
    const invalidOrigin = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      method: 'POST',
      headers: {
        cookie: organizer,
        'content-type': 'application/json',
        origin: 'https://evil.example',
      },
      body: JSON.stringify(validPayload()),
    });

    expect(visitor.status).toBe(401);
    expect(await visitor.json()).toEqual({ error: 'unauthenticated' });
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({ error: 'forbidden' });
    expect(invalidOrigin.status).toBe(403);
    expect(await invalidOrigin.json()).toEqual({ error: 'invalid_origin' });
  });
});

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

async function createEvent(
  cookie: string,
  input: { name: string; startsAt: string },
): Promise<{ id: string }> {
  const response = await fetch(`${backendBaseUrl}/api/organizer/events`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({
      ...validPayload(),
      ...input,
    }),
  });
  expect(response.status).toBe(201);
  const output = await response.json() as { id: string };
  createdEventIds.add(output.id);
  return output;
}

function validPayload(): {
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  priceCents: number;
} {
  return {
    name: 'Evento integrado',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    location: 'Local integrado',
    capacity: 10,
    priceCents: 10000,
  };
}
