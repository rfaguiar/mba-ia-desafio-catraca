import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const partnerApiKey = process.env['PARTNER_API_KEY'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for partner composition');
}
if (!partnerApiKey) {
  throw new Error('PARTNER_API_KEY is required for partner composition');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000001601';
const buyerEmail = 'composition@example.com';

beforeAll(async () => {
  await cleanupFixture();
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Composição da API de parceiros',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 0,
      priceCents: 10_000,
      status: 'published',
    },
  });
});

afterAll(async () => {
  const cleanupErrors: unknown[] = [];
  try {
    await cleanupFixture();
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
    throw new AggregateError(
      cleanupErrors,
      'Partner composition cleanup failed',
    );
  }
});

test('composes all partner routes in the production HTTP entrypoint', async () => {
  const health = await fetch(`${backendBaseUrl}/health`);
  expect(health.status).toBe(200);

  const catalog = await partnerGet('/api/partner/events');
  expect(catalog.status).toBe(200);
  const events = await catalog.json() as Array<Record<string, unknown>>;
  const composedEvent = events.find((event) => event.id === eventId);
  expect(composedEvent).toEqual({
    id: eventId,
    name: 'Composição da API de parceiros',
    startsAt: expect.any(String),
    priceCents: 10_000,
    availableSeats: 1,
  });
  for (const event of events) {
    expect(Object.keys(event).sort()).toEqual([
      'availableSeats',
      'id',
      'name',
      'priceCents',
      'startsAt',
    ]);
  }

  const purchase = await fetch(
    `${backendBaseUrl}/api/partner/events/${eventId}/purchases`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': partnerApiKey,
      },
      body: JSON.stringify({
        buyerEmail: '  Composition@Example.COM  ',
        cardNumber: '4000000000000004',
      }),
    },
  );
  expect(purchase.status).toBe(202);
  const purchased = await purchase.json() as Record<string, unknown>;
  expect(Object.keys(purchased).sort()).toEqual([
    'code',
    'status',
    'ticketId',
  ]);
  expect(purchased).toMatchObject({ status: 'pending' });

  const ticketId = purchased.ticketId;
  expect(typeof ticketId).toBe('string');
  const [ticket, job, account] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: ticketId as string } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: ticketId as string },
    }),
    prisma.user.findUnique({ where: { email: buyerEmail } }),
  ]);
  expect(ticket).toMatchObject({
    eventId,
    participantId: null,
    channel: 'partner',
    buyerEmail,
    status: 'pending',
  });
  expect(job).toMatchObject({
    ticketId,
    kind: 'process_payment',
    payload: { cardSuffix: '0004' },
  });
  expect(account).toBeNull();

  const ticketResponse = await partnerGet(
    `/api/partner/tickets/${ticketId}`,
  );
  expect(ticketResponse.status).toBe(200);
  expect(await ticketResponse.json()).toEqual({
    ticketId,
    code: purchased.code,
    eventId,
    status: 'pending',
    checkedIn: false,
  });
});

test.each([undefined, 'invalid-partner-key'])(
  'authenticates before partner body and resource parsing for key %s',
  async (apiKey) => {
    const responses = await Promise.all([
      fetch(`${backendBaseUrl}/api/partner/events`, {
        headers: apiKey ? { 'x-api-key': apiKey } : {},
      }),
      fetch(
        `${backendBaseUrl}/api/partner/events/missing/purchases`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(apiKey ? { 'x-api-key': apiKey } : {}),
          },
          body: '{',
        },
      ),
      fetch(`${backendBaseUrl}/api/partner/tickets/missing`, {
        headers: apiKey ? { 'x-api-key': apiKey } : {},
      }),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: 'unauthorized' });
    }
  },
);

async function cleanupFixture(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId } },
  });
  await prisma.ticket.deleteMany({ where: { eventId } });
  await prisma.event.deleteMany({ where: { id: eventId } });
}

function partnerGet(path: string): Promise<Response> {
  return fetch(`${backendBaseUrl}${path}`, {
    headers: { 'x-api-key': partnerApiKey },
  });
}
