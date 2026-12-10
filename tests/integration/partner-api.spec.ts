import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f06EventFixtures,
  f06TicketFixtures,
} from '../../apps/backend/prisma/f06-fixtures.js';
import { runSeed, testDatabaseUrl } from './helpers/run-seed.js';

const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const partnerApiKey = process.env['PARTNER_API_KEY'];
if (!partnerApiKey) {
  throw new Error('PARTNER_API_KEY is required for partner API integration');
}
const malformedSensitiveBody =
  '{"buyerEmail":"  Auth@Example.COM  ","cardNumber":"4000000000000004"';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
});
const event = (handle: string) => {
  const fixture = f06EventFixtures.find(
    (candidate) => candidate.handle === handle,
  );
  if (!fixture) throw new Error(`Missing F06 event fixture: ${handle}`);
  return fixture;
};

beforeAll(async () => {
  await runSeed({ resetF06Fixtures: true });
});

afterAll(async () => {
  const cleanupErrors: unknown[] = [];
  try {
    await runSeed({ resetF06Fixtures: true });
  } catch (error) {
    cleanupErrors.push(error);
  } finally {
    try {
      await prisma.$disconnect();
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (cleanupErrors.length > 0) {
    throw new AggregateError(cleanupErrors, 'Partner API cleanup failed');
  }
});

test('lists only publishable events with the exact public shape', async () => {
  const response = await partnerGet('/api/partner/events');

  expect(response.status).toBe(200);
  const body = await response.json() as Array<Record<string, unknown>>;
  expect(body.find(({ id }) => id === event('partner-published').id)).toEqual({
    id: event('partner-published').id,
    name: event('partner-published').handle,
    startsAt: expect.any(String),
    priceCents: 10000,
    availableSeats: 8,
  });
  expect(body.map(({ id }) => id)).not.toContain(event('partner-draft').id);
  expect(body.map(({ id }) => id)).not.toContain(
    event('partner-cancelled').id,
  );
  for (const item of body) {
    expect(Object.keys(item).sort()).toEqual([
      'availableSeats',
      'id',
      'name',
      'priceCents',
      'startsAt',
    ]);
  }
});

test('persists the shared partner reservation before the exact 202', async () => {
  const buyerEmail = 'integration-partner@example.com';
  const usersBefore = await prisma.user.count();
  const response = await partnerFetch(
    `/api/partner/events/${event('partner-published-5').id}/purchases`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        buyerEmail: '  Integration-Partner@Example.COM  ',
        cardNumber: '4000000000000004',
      }),
    },
  );

  expect(response.status).toBe(202);
  expectSanitizedHeaders(response, [
    '  Integration-Partner@Example.COM  ',
    buyerEmail,
    '4000000000000004',
    partnerApiKey,
  ]);
  const body = await response.json() as Record<string, unknown>;
  expect(Object.keys(body).sort()).toEqual(['code', 'status', 'ticketId']);
  expect(body).toMatchObject({ status: 'pending' });
  expect(JSON.stringify(body)).not.toContain('4000000000000004');

  const [ticket, job, participant, usersAfter] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: String(body.ticketId) } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: String(body.ticketId) },
    }),
    prisma.user.findUnique({ where: { email: buyerEmail } }),
    prisma.user.count(),
  ]);
  expect(ticket).toMatchObject({
    eventId: event('partner-published-5').id,
    participantId: null,
    channel: 'partner',
    buyerEmail,
    status: 'pending',
  });
  expect(job).toMatchObject({
    ticketId: String(body.ticketId),
    kind: 'process_payment',
    payload: { cardSuffix: '0004' },
  });
  await prisma.foundationJob.update({
    where: { id: job.id },
    data: { availableAt: new Date('9999-12-31T00:00:00.000Z') },
  });
  expect(participant).toBeNull();
  expect(usersAfter).toBe(usersBefore);

  const ticketResponse = await partnerGet(
    `/api/partner/tickets/${String(body.ticketId)}`,
  );
  expect(ticketResponse.status).toBe(200);
  expect(await ticketResponse.json()).toEqual({
    ticketId: body.ticketId,
    code: body.code,
    eventId: event('partner-published-5').id,
    status: 'pending',
    checkedIn: false,
  });
});

test.each([
  {
    name: 'missing card number',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 'invalid@example.com',
    }),
  },
  {
    name: 'missing buyer email',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      cardNumber: '4000000000000001',
    }),
  },
  {
    name: 'extra field',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 'invalid@example.com',
      cardNumber: '4000000000000001',
      participantId: 'forbidden',
    }),
  },
  {
    name: 'malformed email',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 'invalid',
      cardNumber: '4000000000000001',
    }),
  },
  {
    name: 'numeric buyer email',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 123,
      cardNumber: '4000000000000001',
    }),
  },
  ...[
    '400000000000001',
    '40000000000000001',
    4000000000000001,
  ].map((cardNumber) => ({
    name: `invalid card type or length ${cardNumber}`,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 'invalid@example.com',
      cardNumber,
    }),
  })),
  {
    name: 'malformed JSON',
    headers: { 'content-type': 'application/json' },
    body: '{',
  },
  {
    name: 'wrong content type',
    headers: { 'content-type': 'text/plain' },
    body: 'not-json',
  },
])('rejects $name before event lookup', async ({ headers, body }) => {
  const ticketsBefore = await prisma.ticket.count();
  const jobsBefore = await prisma.foundationJob.count();
  const response = await partnerFetch(
    '/api/partner/events/00000000-0000-4000-8000-000000009999/purchases',
    {
      method: 'POST',
      headers,
      body,
    },
  );

  expect(response.status).toBe(422);
  expectSanitizedHeaders(response, [
    'invalid@example.com',
    '4000000000000001',
    '400000000000001',
    '40000000000000001',
    'participantId',
    partnerApiKey,
  ]);
  expect(await response.json()).toEqual({ error: 'invalid_request' });
  await expect(prisma.ticket.count()).resolves.toBe(ticketsBefore);
  await expect(prisma.foundationJob.count()).resolves.toBe(jobsBefore);
});

test.each(['partner-draft', 'partner-cancelled'])(
  'maps %s to the same unavailable response',
  async (handle) => {
    const before = await Promise.all([
      prisma.ticket.count(),
      prisma.foundationJob.count(),
    ]);
    const response = await purchase(event(handle).id);

    expect(response.status).toBe(404);
    expectSanitizedHeaders(response, [
      'precedence@example.com',
      '4000000000000004',
      partnerApiKey,
    ]);
    expect(await response.json()).toEqual({
      error: 'event_not_available',
    });
    await expect(Promise.all([
      prisma.ticket.count(),
      prisma.foundationJob.count(),
    ])).resolves.toEqual(before);
  },
);

test('maps missing and malformed events before sold out without partial state', async () => {
  const before = await Promise.all([
    prisma.ticket.count(),
    prisma.foundationJob.count(),
  ]);
  const [missing, malformed, soldOut] = await Promise.all([
    purchase('00000000-0000-4000-8000-000000009999'),
    purchase('missing'),
    purchase(event('partner-sold-out').id),
  ]);

  expect(missing.status).toBe(404);
  expectSanitizedHeaders(missing, [
    'precedence@example.com',
    '4000000000000004',
    partnerApiKey,
  ]);
  expect(await missing.json()).toEqual({ error: 'event_not_available' });
  expect(malformed.status).toBe(404);
  expectSanitizedHeaders(malformed, [
    'precedence@example.com',
    '4000000000000004',
    partnerApiKey,
  ]);
  expect(await malformed.json()).toEqual({ error: 'event_not_available' });
  expect(soldOut.status).toBe(409);
  expectSanitizedHeaders(soldOut, [
    'precedence@example.com',
    '4000000000000004',
    partnerApiKey,
  ]);
  expect(await soldOut.json()).toEqual({ error: 'sold_out' });
  await expect(Promise.all([
    prisma.ticket.count(),
    prisma.foundationJob.count(),
  ])).resolves.toEqual(before);
});

test('reads both web and partner tickets through the exact five fields', async () => {
  for (const handle of ['web-ticket', 'partner-ticket']) {
    const fixture = f06TicketFixtures.find(
      (candidate) => candidate.handle === handle,
    );
    if (!fixture) throw new Error(`Missing ticket fixture: ${handle}`);
    const response = await partnerGet(
      `/api/partner/tickets/${fixture.id}`,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ticketId: fixture.id,
      code: fixture.code,
      eventId: fixture.eventId,
      status: fixture.status,
      checkedIn: false,
    });
  }
});

test.each(['missing', '00000000-0000-4000-8000-000000009999'])(
  'maps invalid or missing ticket %s to the stable 404',
  async (ticketId) => {
    const response = await partnerGet(
      `/api/partner/tickets/${ticketId}`,
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'ticket_not_found' });
  },
);

test.each([undefined, 'invalid-partner-key'])(
  'authenticates all routes before body and resources with key %s',
  async (apiKey) => {
    const requests = await Promise.all([
      fetch(`${backendBaseUrl}/api/partner/events`, {
        headers: apiKeyHeaders(apiKey),
      }),
      fetch(
        `${backendBaseUrl}/api/partner/events/00000000-0000-4000-8000-000000009999/purchases`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...apiKeyHeaders(apiKey),
          },
          body: malformedSensitiveBody,
        },
      ),
      fetch(`${backendBaseUrl}/api/partner/tickets/missing`, {
        headers: apiKeyHeaders(apiKey),
      }),
    ]);

    for (const response of requests) {
      expect(response.status).toBe(401);
      expectSanitizedHeaders(
        response,
        [
          '  Auth@Example.COM  ',
          'auth@example.com',
          '4000000000000004',
          partnerApiKey,
          apiKey ?? '',
        ],
      );
      expect(await response.json()).toEqual({ error: 'unauthorized' });
    }
  },
);

test('replays the malformed body after authentication as invalid_request', async () => {
  const response = await partnerFetch(
    '/api/partner/events/00000000-0000-4000-8000-000000009999/purchases',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: malformedSensitiveBody,
    },
  );

  expect(response.status).toBe(422);
  expectSanitizedHeaders(response, [
    '  Auth@Example.COM  ',
    'auth@example.com',
    '4000000000000004',
    partnerApiKey,
  ]);
  expect(await response.json()).toEqual({ error: 'invalid_request' });
});

function partnerGet(path: string): Promise<Response> {
  return partnerFetch(path);
}

async function partnerFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const response = await fetch(`${backendBaseUrl}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      'x-api-key': partnerApiKey,
    },
  });
  expectSanitizedHeaders(response, [partnerApiKey]);
  return response;
}

function purchase(eventId: string): Promise<Response> {
  return partnerFetch(`/api/partner/events/${eventId}/purchases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      buyerEmail: 'precedence@example.com',
      cardNumber: '4000000000000004',
    }),
  });
}

function apiKeyHeaders(apiKey: string | undefined): HeadersInit {
  return apiKey ? { 'x-api-key': apiKey } : {};
}

function expectSanitizedHeaders(
  response: Response,
  forbiddenValues: ReadonlyArray<string>,
): void {
  const serialized = JSON.stringify(
    Object.fromEntries(response.headers.entries()),
  ).toLowerCase();
  for (const value of forbiddenValues) {
    const normalized = value.trim().toLowerCase();
    if (normalized) expect(serialized).not.toContain(normalized);
  }
}
