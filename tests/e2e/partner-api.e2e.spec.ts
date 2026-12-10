import { expect, test } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f06EventFixtures,
  f06TicketFixtures,
} from '../../apps/backend/prisma/f06-fixtures.js';
import { buildFastifyServer } from '../../apps/backend/src/infra/http/fastify-server.js';
import { PartnerApiKeyMiddleware } from '../../apps/backend/src/infra/http/middleware/partner-api-key.js';
import { CreatePurchaseHandler } from '../../apps/backend/src/infra/http/partner/create-purchase.handler.js';
import { partnerRoutes } from '../../apps/backend/src/infra/http/partner/partner.routes.js';
import { runSeed, testEnvironment } from '../integration/helpers/run-seed.js';

const backendBaseUrl = testEnvironment('BACKEND_BASE_URL');
const databaseUrl = testEnvironment('DATABASE_URL');
const partnerApiKey = testEnvironment('PARTNER_API_KEY');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

test.beforeAll(async () => {
  await runSeed({ resetF06Fixtures: true });
});

test.afterAll(async () => {
  try {
    await runSeed({ resetF06Fixtures: true });
  } finally {
    await prisma.$disconnect();
  }
});

test('lists, purchases, observes the worker transition and reads any channel', async () => {
  const published = eventFixture('partner-published');
  const purchaseEvent = eventFixture('partner-published-5');
  const catalogResponse = await partnerGet('/api/partner/events');

  expect(catalogResponse.status).toBe(200);
  const catalog = await catalogResponse.json() as Array<Record<string, unknown>>;
  expect(catalog.find(({ id }) => id === published.id)).toEqual({
    id: published.id,
    name: published.handle,
    startsAt: expect.any(String),
    priceCents: 10_000,
    availableSeats: 8,
  });
  expect(catalog.map(({ id }) => id)).not.toContain(
    eventFixture('partner-draft').id,
  );
  expect(catalog.map(({ id }) => id)).not.toContain(
    eventFixture('partner-cancelled').id,
  );
  for (const event of catalog) {
    expect(Object.keys(event).sort()).toEqual([
      'availableSeats',
      'id',
      'name',
      'priceCents',
      'startsAt',
    ]);
  }

  const buyerEmail = 'e2e-partner@example.com';
  const usersBefore = await prisma.user.count();
  const purchaseResponse = await partnerFetch(
    `/api/partner/events/${purchaseEvent.id}/purchases`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        buyerEmail: '  E2E-Partner@Example.COM  ',
        cardNumber: '4000000000000001',
      }),
    },
  );

  expect(purchaseResponse.status).toBe(202);
  const purchased = await purchaseResponse.json() as Record<string, unknown>;
  expect(Object.keys(purchased).sort()).toEqual([
    'code',
    'status',
    'ticketId',
  ]);
  expect(purchased).toMatchObject({ status: 'pending' });
  const ticketId = String(purchased.ticketId);
  const ticketBeforeWorker = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
  });
  const jobBeforeWorker = await prisma.foundationJob.findFirstOrThrow({
    where: { ticketId },
  });
  expect(ticketBeforeWorker).toMatchObject({
    eventId: purchaseEvent.id,
    channel: 'partner',
    participantId: null,
    buyerEmail,
    status: 'pending',
  });
  expect(jobBeforeWorker).toMatchObject({
    ticketId,
    kind: 'process_payment',
    payload: { cardSuffix: '0001' },
  });
  await expect(prisma.user.findUnique({
    where: { email: buyerEmail },
  })).resolves.toBeNull();
  await expect(prisma.user.count()).resolves.toBe(usersBefore);

  const immediate = await partnerGet(`/api/partner/tickets/${ticketId}`);
  expect(immediate.status).toBe(200);
  expect(await immediate.json()).toEqual({
    ticketId,
    code: purchased.code,
    eventId: purchaseEvent.id,
    status: 'pending',
    checkedIn: false,
  });

  await expect
    .poll(
      async () => {
        const response = await partnerGet(`/api/partner/tickets/${ticketId}`);
        expect(response.status).toBe(200);
        return (await response.json() as { status: string }).status;
      },
      { timeout: 6_000, intervals: [100, 250, 500] },
    )
    .toBe('confirmed');

  const confirmedResponse = await partnerGet(
    `/api/partner/tickets/${ticketId}`,
  );
  expect(await confirmedResponse.json()).toEqual({
    ticketId,
    code: purchased.code,
    eventId: purchaseEvent.id,
    status: 'confirmed',
    checkedIn: false,
  });

  const webTicket = ticketFixture('web-ticket');
  const webResponse = await partnerGet(
    `/api/partner/tickets/${webTicket.id}`,
  );
  expect(webResponse.status).toBe(200);
  expect(await webResponse.json()).toEqual({
    ticketId: webTicket.id,
    code: webTicket.code,
    eventId: webTicket.eventId,
    status: 'confirmed',
    checkedIn: false,
  });
});

test('authenticates before parsing and resolves valid precedence', async () => {
  const malformedBody =
    '{"buyerEmail":"precedence@example.com","cardNumber":"4000000000000001"';
  const paths = [
    { path: '/api/partner/events', init: {} },
    {
      path: '/api/partner/events/missing/purchases',
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: malformedBody,
      },
    },
    { path: '/api/partner/tickets/missing', init: {} },
  ] as const;

  for (const apiKey of [undefined, 'invalid-partner-key']) {
    for (const request of paths) {
      const response = await fetch(`${backendBaseUrl}${request.path}`, {
        ...request.init,
        headers: {
          ...request.init.headers,
          ...(apiKey ? { 'x-api-key': apiKey } : {}),
        },
      });
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: 'unauthorized' });
    }
  }

  const malformed = await partnerFetch(
    '/api/partner/events/missing/purchases',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: malformedBody,
    },
  );
  expect(malformed.status).toBe(422);
  expect(await malformed.json()).toEqual({ error: 'invalid_request' });

  const missing = await partnerFetch(
    '/api/partner/events/missing/purchases',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        buyerEmail: 'precedence@example.com',
        cardNumber: '4000000000000001',
      }),
    },
  );
  expect(missing.status).toBe(404);
  expect(await missing.json()).toEqual({ error: 'event_not_available' });
});

test('sanitizes an injected internal failure over a real Fastify socket', async () => {
  const logs: string[] = [];
  const forbidden = [
    partnerApiKey,
    'ana@example.com',
    '4000000000000001',
    'postgresql://catraca:catraca@database/catraca',
  ];
  const app = buildFastifyServer({
    routes: partnerRoutes({
      createPurchaseHandler: new CreatePurchaseHandler({
        async execute() {
          throw new Error(forbidden.join(' '));
        },
      }),
    }),
    partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(partnerApiKey),
    logger: {
      level: 'info',
      stream: {
        write(message) {
          logs.push(message);
        },
      },
    },
  });
  const address = await app.listen({ host: '127.0.0.1', port: 0 });

  try {
    const eventId = eventFixture('partner-published-5').id;
    const response = await fetch(
      `${address}/api/partner/events/${eventId}/purchases` +
        `?apiKey=${encodeURIComponent(partnerApiKey)}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': partnerApiKey,
        },
        body: JSON.stringify({
          buyerEmail: 'ana@example.com',
          cardNumber: '4000000000000001',
        }),
      },
    );

    expect(response.status).toBe(500);
    const responseText = await response.text();
    expect(JSON.parse(responseText)).toEqual({ error: 'internal_error' });
    const exposed = [
      responseText,
      JSON.stringify(Object.fromEntries(response.headers.entries())),
      logs.join(''),
    ].join(' ').toLowerCase();
    for (const value of forbidden) {
      expect(exposed).not.toContain(value.toLowerCase());
    }
    expect(exposed).not.toContain('stack');
    expect(logs.join('')).toContain('"reqId"');
  } finally {
    await app.close();
  }
});

function eventFixture(
  handle: string,
): (typeof f06EventFixtures)[number] {
  const fixture = f06EventFixtures.find(
    (candidate) => candidate.handle === handle,
  );
  if (!fixture) throw new Error(`Missing F06 event fixture: ${handle}`);
  return fixture;
}

function ticketFixture(
  handle: string,
): (typeof f06TicketFixtures)[number] {
  const fixture = f06TicketFixtures.find(
    (candidate) => candidate.handle === handle,
  );
  if (!fixture) throw new Error(`Missing F06 ticket fixture: ${handle}`);
  return fixture;
}

function partnerGet(path: string): Promise<Response> {
  return partnerFetch(path);
}

function partnerFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${backendBaseUrl}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      'x-api-key': partnerApiKey,
    },
  });
}
