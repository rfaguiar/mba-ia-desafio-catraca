import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { f07EventFixtures } from '../../apps/backend/prisma/f07-fixtures.js';
import { bootstrap } from '../../apps/backend/src/main.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const webOrigin = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const cancelled = f07EventFixtures[2];
let app: Awaited<ReturnType<typeof bootstrap>>;
let organizerA = '';
let organizerB = '';
let participant = '';

describe('operational panel HTTP API', () => {
  beforeAll(async () => {
    app = await bootstrap();
    await app.ready();
    organizerA = await login('organizer-a@catraca.local');
    organizerB = await login('organizer-b@catraca.local');
    participant = await login('participant@catraca.local');
  });

  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
  });

  test('returns coherent persisted counters and cancelled zero seats', async () => {
    const active = await getDashboard(operational.id, organizerA);
    expect(active.statusCode).toBe(200);
    expect(active.json()).toMatchObject({
      eventId: operational.id,
      eventStatus: 'published',
      confirmed: 2,
      pending: 1,
      checkIns: 1,
      availableSeats: 7,
      revenueCents: 22_000,
      refunded: 1,
      checkedAt: expect.any(String),
    });

    const cancelledResponse = await getDashboard(cancelled.id, organizerA);
    expect(cancelledResponse.statusCode).toBe(200);
    expect(cancelledResponse.json()).toMatchObject({
      eventStatus: 'cancelled',
      availableSeats: 0,
      revenueCents: 12_000,
    });
  });

  test('keeps visitor, participant and foreign access neutral', async () => {
    const visitor = await getDashboard(operational.id);
    const forbidden = await getDashboard(operational.id, participant);
    const foreign = await getDashboard(operational.id, organizerB);

    expect(visitor.statusCode).toBe(401);
    expect(visitor.json()).toEqual({ error: 'unauthenticated' });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toEqual({ error: 'forbidden' });
    expect(foreign.statusCode).toBe(404);
    expect(foreign.json()).toEqual({ error: 'not_found' });

    const invalidOrigin = await getDashboard(
      operational.id,
      organizerA,
      'https://evil.example',
    );
    expect(invalidOrigin.statusCode).toBe(403);
    expect(invalidOrigin.json()).toEqual({ error: 'invalid_origin' });
  });
});

async function login(email: string): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: {
      origin: webOrigin,
      'content-type': 'application/json',
    },
    payload: { email, password: 'Catraca123!' },
  });
  expect(response.statusCode).toBe(200);
  const cookie = response.headers['set-cookie']?.split(';', 1)[0];
  if (!cookie) throw new Error('Login did not issue a session cookie');
  return cookie;
}

async function getDashboard(
  eventId: string,
  cookie?: string,
  origin = webOrigin,
) {
  return app.inject({
    method: 'GET',
    url: `/api/organizer/events/${eventId}/dashboard`,
    headers: { ...(cookie ? { cookie } : {}), origin },
  });
}
