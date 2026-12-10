import { expect, test } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f06EventFixtures,
  f06TicketFixtures,
} from '../../apps/backend/prisma/f06-fixtures.js';
import { buildFastifyServer } from '../../apps/backend/src/infra/http/fastify-server.js';
import { PartnerApiKeyMiddleware } from '../../apps/backend/src/infra/http/middleware/partner-api-key.js';
import { ListEventsHandler } from '../../apps/backend/src/infra/http/partner/list-events.handler.js';
import { partnerRoutes } from '../../apps/backend/src/infra/http/partner/partner.routes.js';
import { EventPrismaQueries } from '../../apps/backend/src/infra/queries/event/event.prisma-queries.js';
import { PartnerEventPrismaQueries } from '../../apps/backend/src/infra/queries/partner/partner-event.prisma-queries.js';
import { ListPartnerEventsUseCase } from '../../apps/backend/src/usecase/partner/list-partner-events.usecase.js';
import { runSeed, testEnvironment } from '../integration/helpers/run-seed.js';

const backendBaseUrl = testEnvironment('BACKEND_BASE_URL');
const databaseUrl = testEnvironment('DATABASE_URL');
const partnerApiKey = testEnvironment('PARTNER_API_KEY');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const deferTrigger = 'f06_e2e_defer_payment_job';
const deferFunction = 'f06_e2e_defer_payment_job';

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

test('lists only publishable events with the partner contract', async () => {
  const published = eventFixture('partner-published');
  const catalogResponse = await partnerFetch('/api/partner/events');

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
});

test('purchases pending and observes the worker confirmation', async () => {
  const purchaseEvent = eventFixture('partner-published-5');
  try {
    await installWorkerDeferral();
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

    const immediate = await partnerFetch(`/api/partner/tickets/${ticketId}`);
    expect(immediate.status).toBe(200);
    expect(await immediate.json()).toEqual({
      ticketId,
      code: purchased.code,
      eventId: purchaseEvent.id,
      status: 'pending',
      checkedIn: false,
    });

    const [persistedTicket, persistedJob, participant] = await Promise.all([
      prisma.ticket.findUniqueOrThrow({
        where: { id: ticketId },
        select: { buyerEmail: true, participantId: true },
      }),
      prisma.foundationJob.findFirstOrThrow({
        where: { ticketId },
        select: { id: true },
      }),
      prisma.user.findUnique({
        where: { email: 'e2e-partner@example.com' },
      }),
    ]);
    expect(persistedTicket).toMatchObject({
      participantId: null,
      buyerEmail: 'e2e-partner@example.com',
    });
    expect(participant).toBeNull();
    await prisma.foundationJob.update({
      where: { id: persistedJob.id },
      data: { availableAt: new Date() },
    });

    await expect
      .poll(
        async () => {
          const response = await partnerFetch(
            `/api/partner/tickets/${ticketId}`,
          );
          expect(response.status).toBe(200);
          return (await response.json() as { status: string }).status;
        },
        { timeout: 6_000, intervals: [100, 250, 500] },
      )
      .toBe('confirmed');

    const confirmedResponse = await partnerFetch(
      `/api/partner/tickets/${ticketId}`,
    );
    expect(await confirmedResponse.json()).toEqual({
      ticketId,
      code: purchased.code,
      eventId: purchaseEvent.id,
      status: 'confirmed',
      checkedIn: false,
    });
  } finally {
    await removeWorkerDeferral();
  }
});

test('reads a ticket originally created by the web channel', async () => {
  const webTicket = ticketFixture('web-ticket');
  const webResponse = await partnerFetch(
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

for (const [label, apiKey] of [
  ['missing key', undefined],
  ['invalid key', 'invalid-partner-key'],
] as const) {
  test(`authenticates before parser and resource with ${label}`, async () => {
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
  });
}

test('resolves body before event after authentication', async () => {
  const malformedBody =
    '{"buyerEmail":"precedence@example.com","cardNumber":"4000000000000001"';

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
    'https://database.internal/catraca?token=internal',
    encodeURIComponent(
      'postgresql://database.internal/catraca',
    ),
    'SELECT card_number FROM payment_secrets',
  ];
  const listEvents = new ListPartnerEventsUseCase(
    new PartnerEventPrismaQueries(new EventPrismaQueries(prisma)),
  );
  const app = buildFastifyServer({
    routes: partnerRoutes({
      listEventsHandler: new ListEventsHandler(listEvents),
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
  logs.length = 0;
  await prisma.$executeRawUnsafe(
    'ALTER TABLE "events" RENAME TO "events_f06_e2e_unavailable"',
  );

  try {
    const response = await fetch(
      `${address}/api/partner/events` +
        `?apiKey=${encodeURIComponent(partnerApiKey)}` +
        '&buyerEmail=ana%40example.com' +
        '&cardNumber=4000000000000001' +
        '&databaseUrl=postgresql%3A%2F%2Fdatabase.internal%2Fcatraca',
      {
        headers: {
          'x-api-key': partnerApiKey,
        },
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
    expect(exposed).not.toMatch(/\b(?:select|insert|update|delete|from|where)\b/);
    expect(exposed).not.toMatch(/\b(?:https?|postgres(?:ql)?):\/\//);
    expect(exposed).not.toMatch(
      /[\d!#$%&'*+/=?^_`{|}~a-z.-]+@[a-z.-]+\.[a-z]{2,}/i,
    );
    expect(logs.join('')).toContain('"reqId"');
  } finally {
    try {
      await prisma.$executeRawUnsafe(
        'ALTER TABLE "events_f06_e2e_unavailable" RENAME TO "events"',
      );
    } finally {
      await app.close();
    }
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

async function installWorkerDeferral(): Promise<void> {
  await removeWorkerDeferral();
  await prisma.$executeRawUnsafe(`
    CREATE FUNCTION "${deferFunction}"() RETURNS trigger AS $$
    BEGIN
      NEW."available_at" := '9999-12-31T00:00:00.000Z'::timestamptz;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER "${deferTrigger}"
      BEFORE INSERT ON "foundation_jobs"
      FOR EACH ROW
      WHEN (NEW."kind" = 'process_payment')
      EXECUTE FUNCTION "${deferFunction}"()
  `);
}

async function removeWorkerDeferral(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS "${deferTrigger}" ON "foundation_jobs"`,
  );
  await prisma.$executeRawUnsafe(
    `DROP FUNCTION IF EXISTS "${deferFunction}"()`,
  );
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
