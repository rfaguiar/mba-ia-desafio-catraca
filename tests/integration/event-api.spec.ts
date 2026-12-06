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
    const cleanupErrors: unknown[] = [];
    try {
      if (createdEventIds.size > 0) {
        try {
          await prisma.event.deleteMany({
            where: { id: { in: [...createdEventIds] } },
          });
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
      for (const cookie of issuedCookies) {
        try {
          const response = await fetch(`${backendBaseUrl}/api/auth/logout`, {
            method: 'POST',
            headers: { cookie, origin: webBaseUrl },
          });
          if (response.status !== 204) {
            cleanupErrors.push(
              new Error(`Logout cleanup returned ${response.status}`),
            );
          }
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
    } finally {
      try {
        await prisma.$disconnect();
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Event API cleanup failed');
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

  test('rejects every invalid creation invariant without persistence', async () => {
    const organizer = await login('organizer-a@catraca.local');
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const invalidCases = [
      {
        location: 'Invalido sem nome',
        payload: {
          startsAt: future,
          location: 'Invalido sem nome',
          capacity: 10,
          priceCents: 10000,
        },
        error: 'invalid_request',
      },
      {
        location: 'Invalido no passado',
        payload: {
          ...validPayload(),
          name: 'Evento no passado',
          startsAt: new Date(Date.now() - 86_400_000).toISOString(),
          location: 'Invalido no passado',
        },
        error: 'event_start_not_in_future',
      },
      {
        location: 'Invalido capacidade',
        payload: {
          ...validPayload(),
          name: 'Evento capacidade',
          startsAt: future,
          location: 'Invalido capacidade',
          capacity: 0,
        },
        error: 'invalid_request',
      },
      {
        location: 'Invalido preco',
        payload: {
          ...validPayload(),
          name: 'Evento preco',
          startsAt: future,
          location: 'Invalido preco',
          priceCents: 0,
        },
        error: 'invalid_request',
      },
    ];

    for (const invalid of invalidCases) {
      const response = await fetch(`${backendBaseUrl}/api/organizer/events`, {
        method: 'POST',
        headers: {
          cookie: organizer,
          'content-type': 'application/json',
          origin: webBaseUrl,
        },
        body: JSON.stringify(invalid.payload),
      });
      if (response.status === 201) {
        const leaked = await response.clone().json() as { id: string };
        createdEventIds.add(leaked.id);
      }

      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({ error: invalid.error });
    }
    await expect(prisma.event.count({
      where: {
        location: { in: invalidCases.map(({ location }) => location) },
      },
    })).resolves.toBe(0);
  });

  test('enforces visitor, participant and origin boundaries', async () => {
    const participant = await login('participant@catraca.local');
    const visitor = await fetch(`${backendBaseUrl}/api/organizer/events`);
    const forbidden = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: participant },
    });
    const organizer = await login('organizer-a@catraca.local');
    const blockedLocation = 'Bloqueado por origem';
    const invalidOrigin = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      method: 'POST',
      headers: {
        cookie: organizer,
        'content-type': 'application/json',
        origin: 'https://evil.example',
      },
      body: JSON.stringify({
        ...validPayload(),
        location: blockedLocation,
      }),
    });
    if (invalidOrigin.status === 201) {
      const leaked = await invalidOrigin.clone().json() as { id: string };
      createdEventIds.add(leaked.id);
    }

    expect(visitor.status).toBe(401);
    expect(await visitor.json()).toEqual({ error: 'unauthenticated' });
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({ error: 'forbidden' });
    expect(invalidOrigin.status).toBe(403);
    expect(await invalidOrigin.json()).toEqual({ error: 'invalid_origin' });
    await expect(prisma.event.count({
      where: { location: blockedLocation },
    })).resolves.toBe(0);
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
  expect(output).toMatchObject({
    id: expect.any(String),
    name: input.name,
    startsAt: input.startsAt,
    location: 'Local integrado',
    capacity: 10,
    occupiedSeats: 0,
    availableSeats: 10,
    priceCents: 10000,
    status: 'draft',
    managementUrl: `/organizer/events/${output.id}`,
  });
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
