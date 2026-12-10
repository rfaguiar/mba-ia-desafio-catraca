import { PrismaPg } from '@prisma/adapter-pg';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';
import { bootstrap } from '../../apps/backend/src/main.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const unused = f07TicketFixtures[0];
const other = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
if (!other) throw new Error('F07 other-event ticket is missing');
let app: Awaited<ReturnType<typeof bootstrap>>;
let organizerA = '';
let organizerB = '';
let participant = '';

describe('check-in HTTP API', () => {
  beforeAll(async () => {
    app = await bootstrap();
    await app.ready();
    organizerA = await login('organizer-a@catraca.local');
    organizerB = await login('organizer-b@catraca.local');
    participant = await login('participant@catraca.local');
  });

  beforeEach(async () => {
    await prisma.ticket.update({
      where: { id: unused.id },
      data: { checkedIn: false, checkedInAt: null },
    });
  });

  afterAll(async () => {
    await prisma.ticket.update({
      where: { id: unused.id },
      data: { checkedIn: false, checkedInAt: null },
    });
    await app?.close();
    await prisma.$disconnect();
  });

  test('returns exact invalid-code, success and second-use bodies', async () => {
    const invalid = await post(other.code, organizerA);
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json()).toEqual({
      error: 'ticket_invalid_for_event',
      message: 'Ingresso inválido para este evento',
    });

    const accepted = await post(unused.code, organizerA);
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json()).toMatchObject({
      message: 'Entrada liberada',
      ticket: {
        ticketId: unused.id,
        eventId: operational.id,
        code: unused.code,
        status: 'confirmed',
        checkedIn: true,
        checkedInAt: expect.any(String),
      },
      dashboard: { checkIns: 2 },
    });

    const repeated = await post(unused.code, organizerA);
    expect(repeated.statusCode).toBe(409);
    expect(repeated.json()).toEqual({
      error: 'ticket_already_used',
      message: 'Ingresso já utilizado',
    });
  });

  test('enforces shape, session, role and event ownership', async () => {
    const invalidShape = await app.inject({
      method: 'POST',
      url: `/api/organizer/events/${operational.id}/check-ins`,
      headers: {
        cookie: organizerA,
        origin: 'http://127.0.0.1:3000',
        'content-type': 'application/json',
      },
      payload: { code: '' },
    });
    expect(invalidShape.statusCode).toBe(422);
    expect(invalidShape.json()).toEqual({
      error: 'invalid_request',
      fields: { code: expect.any(String) },
    });

    const visitor = await post(unused.code);
    const forbidden = await post(unused.code, participant);
    const foreign = await post(unused.code, organizerB);
    expect(visitor.statusCode).toBe(401);
    expect(visitor.json()).toEqual({ error: 'unauthenticated' });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toEqual({ error: 'forbidden' });
    expect(foreign.statusCode).toBe(404);
    expect(foreign.json()).toEqual({ error: 'not_found' });
  });
});

async function login(email: string): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: {
      origin: 'http://127.0.0.1:3000',
      'content-type': 'application/json',
    },
    payload: { email, password: 'Catraca123!' },
  });
  expect(response.statusCode).toBe(200);
  const cookie = response.headers['set-cookie']?.split(';', 1)[0];
  if (!cookie) throw new Error('Login did not issue a session cookie');
  return cookie;
}

async function post(code: string, cookie?: string) {
  return app.inject({
    method: 'POST',
    url: `/api/organizer/events/${operational.id}/check-ins`,
    headers: {
      ...(cookie ? { cookie } : {}),
      origin: 'http://127.0.0.1:3000',
      'content-type': 'application/json',
    },
    payload: { code },
  });
}
