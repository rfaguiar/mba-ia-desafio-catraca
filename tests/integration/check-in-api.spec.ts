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
const webOrigin = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const cancelledEvent = f07EventFixtures[2];
const unused = f07TicketFixtures[0];
const other = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
const pending = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-pending',
);
const cancelledTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-cancelled-event',
);
if (!other) throw new Error('F07 other-event ticket is missing');
if (!pending) throw new Error('F07 pending ticket is missing');
if (!cancelledTicket) {
  throw new Error('F07 cancelled-event ticket is missing');
}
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

  test('returns the exact cancelled and non-confirmed decisions', async () => {
    const cancelled = await post(
      cancelledTicket.code,
      organizerA,
      cancelledEvent.id,
    );
    expect(cancelled.statusCode).toBe(409);
    expect(cancelled.json()).toEqual({
      error: 'event_cancelled',
      message: 'Evento cancelado',
    });

    const notConfirmed = await post(pending.code, organizerA);
    expect(notConfirmed.statusCode).toBe(409);
    expect(notConfirmed.json()).toEqual({
      error: 'ticket_not_confirmed',
      message: 'Ingresso não confirmado',
    });
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: cancelledTicket.id } }),
    ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });
    await expect(
      prisma.ticket.findUniqueOrThrow({ where: { id: pending.id } }),
    ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });
  });

  test('enforces shape, session, role and event ownership', async () => {
    for (const payload of [
      {},
      { code: 123 },
      { code: '' },
      { code: 'X'.repeat(33) },
      { code: unused.code, status: 'confirmed' },
    ]) {
      const invalidShape = await app.inject({
        method: 'POST',
        url: `/api/organizer/events/${operational.id}/check-ins`,
        headers: {
          cookie: organizerA,
          origin: webOrigin,
          'content-type': 'application/json',
        },
        payload,
      });
      expect(invalidShape.statusCode).toBe(422);
      expect(invalidShape.json()).toEqual({
        error: 'invalid_request',
        fields: expect.any(Object),
      });
    }

    const invalidOrigin = await post(
      unused.code,
      organizerA,
      operational.id,
      'https://evil.example',
    );
    expect(invalidOrigin.statusCode).toBe(403);
    expect(invalidOrigin.json()).toEqual({ error: 'invalid_origin' });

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

async function post(
  code: string,
  cookie?: string,
  eventId = operational.id,
  origin = webOrigin,
) {
  return app.inject({
    method: 'POST',
    url: `/api/organizer/events/${eventId}/check-ins`,
    headers: {
      ...(cookie ? { cookie } : {}),
      origin,
      'content-type': 'application/json',
    },
    payload: { code },
  });
}
