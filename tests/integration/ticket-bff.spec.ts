import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for ticket BFF');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000001403';
const ticketIds = new Set<string>();
const issuedCookies = new Set<string>();

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { id: { in: [...ticketIds] } } },
  });
  await prisma.ticket.deleteMany({
    where: { id: { in: [...ticketIds] } },
  });
  await prisma.event.deleteMany({ where: { id: eventId } });
  for (const cookie of issuedCookies) {
    await fetch(`${webBaseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie, origin: webBaseUrl },
    });
  }
  await prisma.$disconnect();
});

test('purchases through the same-origin web BFF with the session cookie', async () => {
  const [owner, participant] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-a@catraca.local' },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'participant@catraca.local' },
    }),
  ]);
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Compra via BFF F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 0,
      priceCents: 10_000,
      status: 'published',
    },
  });
  const cookie = await login();

  const response = await fetch(`${webBaseUrl}/api/events/${eventId}/purchases`, {
    method: 'POST',
    headers: {
      cookie,
      origin: webBaseUrl,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      cardNumber: '4000000000000001',
      participantId: owner.id,
    }),
  });

  expect(response.status).toBe(202);
  const body = await response.json() as { ticketId: string };
  ticketIds.add(body.ticketId);
  expect(body).toMatchObject({
    eventId,
    status: 'pending',
    checkedIn: false,
    priceCents: 10_000,
  });
  expect(JSON.stringify(body)).not.toContain('4000000000000001');
  expect(response.headers.get('location')).toBeNull();
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: body.ticketId },
  })).resolves.toMatchObject({
    eventId,
    participantId: participant.id,
    buyerEmail: null,
    channel: 'web',
  });
  await expect(prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: body.ticketId },
  })).resolves.toMatchObject({
    ticketId: body.ticketId,
    kind: 'process_payment',
    payload: { cardSuffix: '0001' },
  });
  const soldOut = await fetch(
    `${webBaseUrl}/api/events/${eventId}/purchases`,
    {
      method: 'POST',
      headers: {
        cookie,
        origin: webBaseUrl,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ cardNumber: '4000000000000004' }),
    },
  );
  expect(soldOut.status).toBe(409);
  expect(await soldOut.json()).toEqual({ error: 'sold_out' });
});

async function login(): Promise<string> {
  const response = await fetch(`${webBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      origin: webBaseUrl,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      email: 'participant@catraca.local',
      password: 'Catraca123!',
    }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('BFF login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}
