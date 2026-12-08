import { afterAll, describe, expect, test } from 'vitest';

const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';

const issuedCookies = new Set<string>();

describe('participant ticket list BFF', () => {
  afterAll(async () => {
    for (const cookie of issuedCookies) {
      await fetch(`${webBaseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { cookie, origin: webBaseUrl },
      });
    }
  });

  test('preserves 401 without rendering a ticket collection', async () => {
    const response = await fetch(`${webBaseUrl}/api/me/tickets`);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'unauthenticated' });
  });

  test('forwards cookie, status and sanitized list without exposing Fastify', async () => {
    const cookie = await login();

    const response = await fetch(`${webBaseUrl}/api/me/tickets`, {
      headers: { cookie },
    });

    expect(response.status).toBe(200);
    const bodyText = await response.text();
    const body = JSON.parse(bodyText) as {
      tickets: Array<{
        ticketId: string;
        code: string;
        status: string;
        priceCents: number;
        createdAt: string;
        event: {
          id: string;
          name: string;
          startsAt: string;
          location: string;
        };
      }>;
    };
    expect(Array.isArray(body.tickets)).toBe(true);
    expect(body.tickets.every((ticket) =>
      typeof ticket.ticketId === 'string' &&
      typeof ticket.code === 'string' &&
      typeof ticket.status === 'string' &&
      typeof ticket.priceCents === 'number' &&
      typeof ticket.createdAt === 'string' &&
      typeof ticket.event.id === 'string' &&
      typeof ticket.event.name === 'string' &&
      typeof ticket.event.startsAt === 'string' &&
      typeof ticket.event.location === 'string',
    )).toBe(true);
    expect(bodyText).not.toContain(backendBaseUrl);
    expect(bodyText).not.toMatch(
      /participantId|buyerEmail|cardSuffix|jobId|ownerId|occupiedSeats/,
    );
    expect(response.headers.get('location')).toBeNull();
  });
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
