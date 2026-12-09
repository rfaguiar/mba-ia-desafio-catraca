import { PrismaPg } from '@prisma/adapter-pg';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for ticket PII');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const exec = promisify(execFile);
const eventId = '00000000-0000-4000-8000-000000001601';
const cardNumber = '4000000000000001';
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

test('keeps the complete card out of persistence, responses and backend logs', async () => {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Privacidade F04',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 1,
      occupiedSeats: 0,
      priceCents: 10_000,
      status: 'published',
    },
  });
  const cookie = await login();

  const response = await fetch(
    `${webBaseUrl}/api/events/${eventId}/purchases`,
    {
      method: 'POST',
      headers: {
        cookie,
        origin: webBaseUrl,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ cardNumber }),
    },
  );
  expect(response.status).toBe(202);
  const body = await response.text();
  const parsed = JSON.parse(body) as { ticketId: string };
  ticketIds.add(parsed.ticketId);

  const [ticket, job] = await Promise.all([
    prisma.ticket.findUniqueOrThrow({ where: { id: parsed.ticketId } }),
    prisma.foundationJob.findFirstOrThrow({
      where: { ticketId: parsed.ticketId },
    }),
  ]);
  expect(job).toMatchObject({
    payload: { cardSuffix: '0001' },
    lastError: null,
  });
  const { stdout, stderr } = await exec(
    'docker',
    ['compose', 'logs', '--no-color', 'backend'],
    { cwd: process.cwd(), maxBuffer: 16 * 1024 * 1024 },
  );
  for (const observable of [
    body,
    JSON.stringify(ticket),
    JSON.stringify(job),
    stdout,
    stderr,
  ]) {
    expect(observable).not.toContain(cardNumber);
  }
  expect(body).not.toContain('cardNumber');
  expect(body).not.toContain('cardSuffix');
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
  if (!cookie) throw new Error('Login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}
