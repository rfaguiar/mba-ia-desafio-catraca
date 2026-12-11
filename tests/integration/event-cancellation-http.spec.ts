import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const execFileAsync = promisify(execFile);
const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const ids = {
  cancellable: '00000000-0000-4000-8000-000000001801',
  draft: '00000000-0000-4000-8000-000000001802',
  cancelled: '00000000-0000-4000-8000-000000001803',
  other: '00000000-0000-4000-8000-000000001804',
  confirmed: '00000000-0000-4000-8000-000000001811',
  pending: '00000000-0000-4000-8000-000000001812',
  declined: '00000000-0000-4000-8000-000000001813',
} as const;

let ownerCookie = '';
let participantCookie = '';

beforeAll(async () => {
  await execFileAsync(
    'npm',
    [
      'run',
      'prisma:seed:f08-cancellation-fixtures',
      '--workspace',
      '@catraca/backend',
    ],
    {
      cwd: process.cwd(),
      env: process.env,
      shell: process.platform === 'win32',
    },
  );
  ownerCookie = await login('organizer-a@catraca.local');
  participantCookie = await login('participant@catraca.local');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('event cancellation HTTP boundary', () => {
  test('owner cancellation atomically transitions terminal state', async () => {
    const response = await cancel(ownerCookie, ids.cancellable, true);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      eventId: ids.cancellable,
      status: 'cancelled',
      refundedCount: 1,
      cancelledCount: 1,
      availableSeats: 0,
      revenueCents: 0,
      idempotent: false,
    });

    await expect(prisma.event.findUniqueOrThrow({
      where: { id: ids.cancellable },
      select: { status: true, occupiedSeats: true },
    })).resolves.toEqual({ status: 'cancelled', occupiedSeats: 0 });
    await expect(prisma.ticket.findMany({
      where: { id: { in: [ids.confirmed, ids.pending, ids.declined] } },
      select: { id: true, status: true },
      orderBy: { id: 'asc' },
    })).resolves.toEqual([
      { id: ids.confirmed, status: 'refunded' },
      { id: ids.pending, status: 'cancelled' },
      { id: ids.declined, status: 'declined' },
    ]);
    await expect(prisma.eventCancellationEvent.count({
      where: { eventId: ids.cancellable },
    })).resolves.toBe(1);
  });

  test('repeat is idempotent and draft/foreign/access errors are stable', async () => {
    const repeat = await cancel(ownerCookie, ids.cancellable, true);
    expect(repeat.status).toBe(200);
    await expect(repeat.json()).resolves.toMatchObject({
      idempotent: true,
      refundedCount: 1,
      cancelledCount: 1,
    });

    const draft = await cancel(ownerCookie, ids.draft, true);
    expect(draft.status).toBe(409);
    await expect(draft.json()).resolves.toEqual({
      error: 'event_not_operable',
    });

    const foreign = await cancel(ownerCookie, ids.other, true);
    expect(foreign.status).toBe(404);
    await expect(foreign.json()).resolves.toEqual({ error: 'not_found' });

    const participant = await cancel(participantCookie, ids.cancellable, true);
    expect(participant.status).toBe(403);
    await expect(participant.json()).resolves.toEqual({ error: 'forbidden' });
  });

  test('requires explicit confirmation and an authenticated principal', async () => {
    const invalid = await cancel(ownerCookie, ids.cancelled, false);
    expect(invalid.status).toBe(422);
    await expect(invalid.json()).resolves.toEqual({
      error: 'invalid_request',
      fields: { confirmed: 'Invalid input: expected true' },
    });

    const visitor = await cancel('', ids.cancellable, true);
    expect(visitor.status).toBe(401);
    await expect(visitor.json()).resolves.toEqual({
      error: 'unauthenticated',
    });
  });

  test('maps parser-level invalid bodies to the stable request error', async () => {
    for (const body of ['', '{"confirmed":']) {
      const response = await fetch(
        `${backendBaseUrl}/api/organizer/events/${ids.cancelled}/cancel`,
        {
          method: 'POST',
          headers: jsonHeaders(ownerCookie),
          ...(body ? { body } : {}),
        },
      );
      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toEqual({
        error: 'invalid_request',
      });
    }

    const invalidMedia = await fetch(
      `${backendBaseUrl}/api/organizer/events/${ids.cancelled}/cancel`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/xml',
          cookie: ownerCookie,
          origin: webBaseUrl,
        },
        body: 'confirmed=true',
      },
    );
    expect(invalidMedia.status).toBe(415);
    await expect(invalidMedia.json()).resolves.toEqual({
      error: 'unsupported_media_type',
    });
  });

  test('preparation probes expose terminal catalog, snapshot and check-in', async () => {
    const catalog = await authenticated(
      `${backendBaseUrl}/api/f08/partner-catalog-probe`,
      ownerCookie,
    );
    expect(catalog.status).toBe(200);
    const catalogBody = await catalog.json() as Array<{ id: string }>;
    expect(catalogBody.map(({ id }) => id)).not.toContain(ids.cancelled);

    const snapshot = await authenticated(
      `${backendBaseUrl}/api/f08/events/${ids.cancelled}/operational-snapshot`,
      ownerCookie,
    );
    expect(snapshot.status).toBe(200);
    await expect(snapshot.json()).resolves.toEqual({
      eventId: ids.cancelled,
      eventStatus: 'cancelled',
      cancelledAt: expect.any(String),
      availableSeats: 0,
      revenueCents: 0,
      refunded: 2,
    });

    const invalidCode = await fetch(
      `${backendBaseUrl}/api/f08/events/${ids.cancelled}/check-in-probe`,
      {
        method: 'POST',
        headers: jsonHeaders(ownerCookie),
        body: JSON.stringify({ code: 'inexistent' }),
      },
    );
    expect(invalidCode.status).toBe(422);
    await expect(invalidCode.json()).resolves.toEqual({
      message: 'Ingresso inválido para este evento',
    });

    const validCode = await fetch(
      `${backendBaseUrl}/api/f08/events/${ids.cancelled}/check-in-probe`,
      {
        method: 'POST',
        headers: jsonHeaders(ownerCookie),
        body: JSON.stringify({ code: 'F08-CANCELLED-EVENT' }),
      },
    );
    expect(validCode.status).toBe(409);
    await expect(validCode.json()).resolves.toEqual({
      message: 'Evento cancelado',
    });
  });
});

function authenticated(url: string, cookie: string): Promise<Response> {
  return fetch(url, { headers: { cookie } });
}

function cancel(
  cookie: string,
  eventId: string,
  confirmed: boolean,
): Promise<Response> {
  return fetch(`${backendBaseUrl}/api/organizer/events/${eventId}/cancel`, {
    method: 'POST',
    headers: jsonHeaders(cookie),
    body: JSON.stringify({ confirmed }),
  });
}

function jsonHeaders(cookie: string): Record<string, string> {
  return {
    'content-type': 'application/json',
    origin: webBaseUrl,
    ...(cookie ? { cookie } : {}),
  };
}

async function login(email: string): Promise<string> {
  const response = await fetch(`${backendBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({ email, password: 'Catraca123!' }),
  });
  expect(response.status).toBe(200);
  return response.headers.get('set-cookie')?.split(';', 1)[0] ?? '';
}
