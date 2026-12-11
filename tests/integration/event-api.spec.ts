import { afterAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { runMigrations, runSeed } from './helpers/run-seed.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) throw new Error('DATABASE_URL is required for event API');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const issuedCookies = new Set<string>();
const createdEventIds = new Set<string>();
describe('event creation and owner list API', () => {
  afterAll(async () => {
    const cleanupErrors: unknown[] = [];
    try {
      if (createdEventIds.size > 0) {
        try {
          await prisma.event.deleteMany({
            where: { id: { in: [...createdEventIds] } },
          });
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
      for (const cookie of issuedCookies) {
        try {
          const response = await fetch(`${backendBaseUrl}/api/auth/logout`, {
            method: 'POST',
            headers: { cookie, origin: webBaseUrl },
          });
          if (response.status !== 204) {
            cleanupErrors.push(
              new Error(`Logout cleanup returned ${response.status}`),
            );
          }
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
    } finally {
      try {
        await prisma.$disconnect();
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Event API cleanup failed');
    }
  });

  test('persists valid creation and lists only events owned by the session', async () => {
    const organizerA = await login('organizer-a@catraca.local');
    const organizerB = await login('organizer-b@catraca.local');
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const owned = await createEvent(organizerA, {
      name: 'Evento integrado A',
      startsAt,
    });

    const foreign = await createEvent(organizerB, {
      name: 'Evento integrado B',
      startsAt,
    });

    const listing = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: organizerA },
    });

    expect(listing.status).toBe(200);
    const events = await listing.json() as Array<{ id: string }>;
    expect(events).toContainEqual(expect.objectContaining({ id: owned.id }));
    expect(events).not.toContainEqual(
      expect.objectContaining({ id: foreign.id }),
    );
    await expect(prisma.event.findUnique({
      where: { id: owned.id },
    })).resolves.toMatchObject({
      id: owned.id,
      status: 'draft',
      occupiedSeats: 0,
    });
  });

  test('exposes the contract event states from the seed', async () => {
    const organizerA = await login('organizer-a@catraca.local');

    const response = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: organizerA },
    });

    expect(response.status).toBe(200);
    const events = await response.json() as Array<{
      id: string;
      name: string;
      status: string;
      occupiedSeats: number;
    }>;
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Rascunho A',
          status: 'draft',
          occupiedSeats: 0,
        }),
        expect.objectContaining({
          name: 'Publicado A',
          status: 'published',
          occupiedSeats: 3,
        }),
        expect.objectContaining({
          name: 'Cancelado A',
          status: 'cancelled',
        }),
      ]),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ name: 'Publicado B' }),
    );
  });

  test('preserves fixture mutations across seed reruns', async () => {
    await runSeed({ resetF04Fixtures: true });
    await assertF04SeedPrerequisites();
    await assertF04Activation();
    const fixtureIds = [
      '00000000-0000-4000-8000-000000000101',
      '00000000-0000-4000-8000-000000000102',
      '00000000-0000-4000-8000-000000000103',
      '00000000-0000-4000-8000-000000000104',
    ];
    const originals = await prisma.event.findMany({
      where: { id: { in: fixtureIds } },
    });
    const expiredId = fixtureIds[0]!;
    const futureId = fixtureIds[1]!;
    const customFuture = new Date(Date.now() + 20 * 86_400_000);
    const reconciliationEventId =
      '00000000-0000-4000-8000-000000000201';
    const reconciliationTicketId =
      '00000000-0000-4000-8000-000000000299';
    const reconciliationJobId =
      '00000000-0000-4000-8000-000000001299';
    let runFailed = false;
    let runError: unknown;
    try {
      await prisma.event.update({
        where: { id: expiredId },
        data: {
          priceCents: 12000,
          occupiedSeats: 2,
          status: 'published',
          startsAt: new Date(Date.now() - 86_400_000),
        },
      });
      await prisma.event.update({
        where: { id: futureId },
        data: {
          priceCents: 13000,
          occupiedSeats: 4,
          status: 'draft',
          startsAt: customFuture,
        },
      });
      await prisma.ticket.create({
        data: {
          id: reconciliationTicketId,
          eventId: reconciliationEventId,
          channel: 'partner',
          buyerEmail: 'seed-reconciliation@example.com',
          priceCents: 10000,
          code: 'F04-SEED-RECONCILIATION',
          status: 'pending',
        },
      });
      await prisma.foundationJob.create({
        data: {
          id: reconciliationJobId,
          kind: 'process_payment',
          ticketId: reconciliationTicketId,
          payload: { cardSuffix: '0001' },
          availableAt: new Date(Date.now() + 86_400_000),
        },
      });
      await prisma.event.update({
        where: { id: reconciliationEventId },
        data: { occupiedSeats: 1 },
      });
      await prisma.foundationJob.update({
        where: {
          id: '00000000-0000-4000-8000-000000001213',
        },
        data: { availableAt: new Date(Date.now() + 86_400_000) },
      });
      await runSeed();
      await expect(
        prisma.foundationJob.findUnique({
          where: { id: reconciliationJobId },
        }),
      ).resolves.toMatchObject({
        ticketId: reconciliationTicketId,
        status: 'pending',
      });
      await expect(
        prisma.ticket.findUnique({
          where: { id: reconciliationTicketId },
        }),
      ).resolves.toMatchObject({
        eventId: reconciliationEventId,
        status: 'pending',
      });
      await expect(
        prisma.event.findUniqueOrThrow({
          where: { id: reconciliationEventId },
        }),
      ).resolves.toMatchObject({ occupiedSeats: 1 });
      await expect(
        prisma.foundationJob.findUniqueOrThrow({
          where: {
            id: '00000000-0000-4000-8000-000000001213',
          },
        }),
      ).resolves.toMatchObject({
        availableAt: new Date('9999-12-31T00:00:00.000Z'),
      });
      await runSeed({ resetF04Fixtures: true });
      const refreshed = await prisma.event.findUniqueOrThrow({
        where: { id: expiredId },
      });
      expect(refreshed).toMatchObject({
        priceCents: 12000,
        occupiedSeats: 2,
        status: 'published',
      });
      expect(refreshed.startsAt.getTime()).toBeGreaterThan(Date.now());
      await expect(prisma.event.findUnique({
        where: { id: futureId },
      })).resolves.toMatchObject({
        priceCents: 13000,
        occupiedSeats: 4,
        status: 'draft',
        startsAt: customFuture,
      });
      await expect(
        prisma.foundationJob.findUnique({
          where: { id: reconciliationJobId },
        }),
      ).resolves.toBeNull();
      await expect(
        prisma.ticket.findUnique({
          where: { id: reconciliationTicketId },
        }),
      ).resolves.toBeNull();
      await expect(
        prisma.event.findUniqueOrThrow({
          where: { id: reconciliationEventId },
        }),
      ).resolves.toMatchObject({ occupiedSeats: 0 });
      await assertF04SeedPrerequisites();
    } catch (error) {
      runFailed = true;
      runError = error;
    }

    const cleanupErrors: unknown[] = [];
    await prisma.foundationJob.deleteMany({
      where: { id: reconciliationJobId },
    });
    await prisma.ticket.deleteMany({
      where: { id: reconciliationTicketId },
    });
    for (const original of originals) {
      try {
        await prisma.event.update({
          where: { id: original.id },
          data: {
            ownerId: original.ownerId,
            name: original.name,
            startsAt: original.startsAt,
            location: original.location,
            capacity: original.capacity,
            occupiedSeats: original.occupiedSeats,
            priceCents: original.priceCents,
            status: original.status,
          },
        });
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    if (cleanupErrors.length > 0) {
      const failures = runFailed
        ? [runError, ...cleanupErrors]
        : cleanupErrors;
      throw new AggregateError(
        failures,
        'Seed fixture cleanup failed',
      );
    }
    if (runFailed) throw runError;
  }, 30_000);

  test('rejects every invalid creation invariant without persistence', async () => {
    const organizer = await login('organizer-a@catraca.local');
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const invalidCases = [
      {
        location: 'Invalido sem nome',
        payload: {
          startsAt: future,
          location: 'Invalido sem nome',
          capacity: 10,
          priceCents: 10000,
        },
        error: 'invalid_request',
      },
      {
        location: 'Invalido no passado',
        payload: {
          ...validPayload(),
          name: 'Evento no passado',
          startsAt: new Date(Date.now() - 86_400_000).toISOString(),
          location: 'Invalido no passado',
        },
        error: 'event_start_not_in_future',
      },
      {
        location: 'Invalido capacidade',
        payload: {
          ...validPayload(),
          name: 'Evento capacidade',
          startsAt: future,
          location: 'Invalido capacidade',
          capacity: 0,
        },
        error: 'invalid_request',
      },
      {
        location: 'Invalido preco',
        payload: {
          ...validPayload(),
          name: 'Evento preco',
          startsAt: future,
          location: 'Invalido preco',
          priceCents: 0,
        },
        error: 'invalid_request',
      },
    ];

    for (const invalid of invalidCases) {
      const response = await fetch(`${backendBaseUrl}/api/organizer/events`, {
        method: 'POST',
        headers: {
          cookie: organizer,
          'content-type': 'application/json',
          origin: webBaseUrl,
        },
        body: JSON.stringify(invalid.payload),
      });
      if (response.status === 201) {
        const leaked = await response.clone().json() as { id: string };
        createdEventIds.add(leaked.id);
      }

      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({ error: invalid.error });
    }
    await expect(prisma.event.count({
      where: {
        location: { in: invalidCases.map(({ location }) => location) },
      },
    })).resolves.toBe(0);
  });

  test('manages detail, atomic edits and explicit publication', async () => {
    const organizerA = await login('organizer-a@catraca.local');
    const organizerB = await login('organizer-b@catraca.local');
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const owned = await createEvent(organizerA, {
      name: 'Evento gerido A',
      startsAt,
    });
    const foreign = await createEvent(organizerB, {
      name: 'Evento gerido B',
      startsAt,
    });

    const detail = await fetch(
      `${backendBaseUrl}/api/organizer/events/${owned.id}`,
      { headers: { cookie: organizerA } },
    );
    expect(detail.status).toBe(200);
    expect(await detail.json()).toMatchObject({
      id: owned.id,
      status: 'draft',
      managementUrl: `/organizer/events/${owned.id}`,
    });

    const hidden = await fetch(
      `${backendBaseUrl}/api/organizer/events/${foreign.id}`,
      { headers: { cookie: organizerA } },
    );
    const missing = await fetch(
      `${backendBaseUrl}/api/organizer/events/event-inexistente`,
      { headers: { cookie: organizerA } },
    );
    expect(hidden.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await hidden.clone().text()).toBe(await missing.clone().text());
    expect(await hidden.clone().json()).toEqual({ error: 'not_found' });

    await prisma.event.update({
      where: { id: owned.id },
      data: { occupiedSeats: 3 },
    });
    const atomicFailure = await patchEvent(organizerA, owned.id, {
      name: 'Nome nao persistir',
      startsAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    expect(atomicFailure.status).toBe(422);
    expect(await atomicFailure.json()).toEqual({
      error: 'event_start_not_in_future',
    });
    await expect(prisma.event.findUnique({
      where: { id: owned.id },
    })).resolves.toMatchObject({ name: 'Evento gerido A' });

    const capacityConflict = await patchEvent(organizerA, owned.id, {
      name: 'Capacidade nao persistir',
      capacity: 2,
    });
    expect(capacityConflict.status).toBe(409);
    expect(await capacityConflict.json()).toEqual({
      error: 'capacity_below_occupied',
      minCapacity: 3,
    });
    await expect(prisma.event.findUnique({
      where: { id: owned.id },
    })).resolves.toMatchObject({
      name: 'Evento gerido A',
      capacity: 10,
      occupiedSeats: 3,
    });

    const validEdit = await patchEvent(organizerA, owned.id, {
      capacity: 12,
      priceCents: 12000,
    });
    expect(validEdit.status).toBe(200);
    expect(await validEdit.json()).toMatchObject({
      capacity: 12,
      occupiedSeats: 3,
      availableSeats: 9,
      priceCents: 12000,
    });

    const published = await publishEvent(organizerA, owned.id);
    expect(published.status).toBe(200);
    expect(await published.json()).toMatchObject({
      id: owned.id,
      status: 'published',
    });
    const repeated = await publishEvent(organizerA, owned.id);
    expect(repeated.status).toBe(409);
    expect(await repeated.json()).toEqual({
      error: 'event_not_operable',
    });

    const foreignPublish = await publishEvent(organizerA, foreign.id);
    expect(foreignPublish.status).toBe(404);
    expect(await foreignPublish.json()).toEqual({ error: 'not_found' });

    const foreignRow = await prisma.event.findUniqueOrThrow({
      where: { id: foreign.id },
      select: { ownerId: true },
    });
    await prisma.event.update({
      where: { id: foreign.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledById: foreignRow.ownerId,
        occupiedSeats: 0,
      },
    });
    const cancelledPublish = await publishEvent(organizerB, foreign.id);
    expect(cancelledPublish.status).toBe(409);
    expect(await cancelledPublish.json()).toEqual({
      error: 'event_not_operable',
    });
  });

  test('enforces visitor, participant and origin boundaries', async () => {
    const participant = await login('participant@catraca.local');
    const visitor = await fetch(`${backendBaseUrl}/api/organizer/events`);
    const forbidden = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      headers: { cookie: participant },
    });
    const organizer = await login('organizer-a@catraca.local');
    const blockedLocation = 'Bloqueado por origem';
    const invalidOrigin = await fetch(`${backendBaseUrl}/api/organizer/events`, {
      method: 'POST',
      headers: {
        cookie: organizer,
        'content-type': 'application/json',
        origin: 'https://evil.example',
      },
      body: JSON.stringify({
        ...validPayload(),
        location: blockedLocation,
      }),
    });
    if (invalidOrigin.status === 201) {
      const leaked = await invalidOrigin.clone().json() as { id: string };
      createdEventIds.add(leaked.id);
    }

    expect(visitor.status).toBe(401);
    expect(await visitor.json()).toEqual({ error: 'unauthenticated' });
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({ error: 'forbidden' });
    expect(invalidOrigin.status).toBe(403);
    expect(await invalidOrigin.json()).toEqual({ error: 'invalid_origin' });
    await expect(prisma.event.count({
      where: { location: blockedLocation },
    })).resolves.toBe(0);
  });

  test('lists only persisted published events in the public projection', async () => {
    const organizer = await login('organizer-a@catraca.local');
    const startsAt = new Date(Date.now() + 172_800_000).toISOString();
    const published = await createEvent(organizer, {
      name: 'Evento público integrado',
      startsAt,
    });
    const draft = await createEvent(organizer, {
      name: 'Evento rascunho integrado',
      startsAt: new Date(Date.now() + 259_200_000).toISOString(),
    });
    const cancelled = await createEvent(organizer, {
      name: 'Evento cancelado integrado',
      startsAt: new Date(Date.now() + 345_600_000).toISOString(),
    });
    await publishEvent(organizer, published.id);
    await prisma.event.update({
      where: { id: published.id },
      data: { occupiedSeats: 3 },
    });
    const cancelledOwner = await prisma.event.findUniqueOrThrow({
      where: { id: cancelled.id },
      select: { ownerId: true },
    });
    await prisma.event.update({
      where: { id: cancelled.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledById: cancelledOwner.ownerId,
        occupiedSeats: 0,
      },
    });

    const response = await fetch(`${backendBaseUrl}/api/events`);
    expect(response.status).toBe(200);
    const events = await response.json() as Array<Record<string, unknown>>;
    expect(events).toContainEqual({
      id: published.id,
      name: 'Evento público integrado',
      startsAt,
      location: 'Local integrado',
      priceCents: 10000,
      availableSeats: 7,
    });
    expect(events).not.toContainEqual(
      expect.objectContaining({ id: draft.id }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ id: cancelled.id }),
    );
    for (const event of events) {
      expect(event).not.toHaveProperty('ownerId');
      expect(event).not.toHaveProperty('occupiedSeats');
      expect(event).not.toHaveProperty('status');
    }
  });
});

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
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  if (!cookie) throw new Error('Login did not issue a session cookie');
  issuedCookies.add(cookie);
  return cookie;
}

async function createEvent(
  cookie: string,
  input: { name: string; startsAt: string },
): Promise<{ id: string }> {
  const response = await fetch(`${backendBaseUrl}/api/organizer/events`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify({
      ...validPayload(),
      ...input,
    }),
  });
  if (response.status === 201) {
    const accepted = await response.clone().json() as { id: string };
    createdEventIds.add(accepted.id);
  }
  expect(response.status).toBe(201);
  const output = await response.json() as { id: string };
  expect(output).toMatchObject({
    id: expect.any(String),
    name: input.name,
    startsAt: input.startsAt,
    location: 'Local integrado',
    capacity: 10,
    occupiedSeats: 0,
    availableSeats: 10,
    priceCents: 10000,
    status: 'draft',
    managementUrl: `/organizer/events/${output.id}`,
  });
  return output;
}

function patchEvent(
  cookie: string,
  eventId: string,
  payload: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${backendBaseUrl}/api/organizer/events/${eventId}`, {
    method: 'PATCH',
    headers: {
      cookie,
      'content-type': 'application/json',
      origin: webBaseUrl,
    },
    body: JSON.stringify(payload),
  });
}

function publishEvent(cookie: string, eventId: string): Promise<Response> {
  return fetch(
    `${backendBaseUrl}/api/organizer/events/${eventId}/publish`,
    {
      method: 'POST',
      headers: { cookie, origin: webBaseUrl },
    },
  );
}

async function assertF04Activation(): Promise<void> {
  const schema = `f04_activation_${process.pid}`;
  const databaseUrl = configDatabaseUrl(schema);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  const activationPrisma = new PrismaClient({
    adapter: new PrismaPg(databaseUrl, { schema }),
  });
  let operationError: unknown;
  try {
    await runMigrations(databaseUrl);
    await runSeed({ databaseUrl });
    const activationStartedAt = new Date();
    await runSeed({
      activateF04PaymentJobs: true,
      databaseUrl,
    });
    const jobs = await activationPrisma.foundationJob.findMany({
      where: {
        ticketId: {
          in: [
            '00000000-0000-4000-8000-000000000213',
            '00000000-0000-4000-8000-000000000214',
            '00000000-0000-4000-8000-000000000215',
            '00000000-0000-4000-8000-000000000216',
            '00000000-0000-4000-8000-000000000217',
          ],
        },
      },
      include: { ticket: true },
      orderBy: { ticketId: 'asc' },
    });
    expect(jobs).toHaveLength(5);
    expect(
      jobs.every(
        (job) =>
          job.status === 'pending' &&
          job.ticket !== null &&
          job.createdAt.getTime() >= activationStartedAt.getTime() &&
          job.availableAt.getTime() === job.createdAt.getTime() &&
          job.ticket.createdAt.getTime() === job.createdAt.getTime(),
      ),
    ).toBe(true);
  } catch (error) {
    operationError = error;
  } finally {
    const cleanupErrors: unknown[] = [];
    try {
      await activationPrisma.$disconnect();
    } catch (error) {
      cleanupErrors.push(error);
    }
    try {
      await prisma.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
      );
    } catch (error) {
      cleanupErrors.push(error);
    }
    if (cleanupErrors.length > 0) {
      operationError = operationError
        ? new AggregateError(
            [operationError, ...cleanupErrors],
            'F04 activation and cleanup failed',
          )
        : new AggregateError(cleanupErrors, 'F04 activation cleanup failed');
    }
  }
  if (operationError) throw operationError;
}

function configDatabaseUrl(schema: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', schema);
  return url.toString();
}

async function assertF04SeedPrerequisites(): Promise<void> {
  const events = await prisma.event.findMany({
    where: {
      id: {
        in: [
          '00000000-0000-4000-8000-000000000201',
          '00000000-0000-4000-8000-000000000202',
          '00000000-0000-4000-8000-000000000203',
          '00000000-0000-4000-8000-000000000204',
          '00000000-0000-4000-8000-000000000205',
        ],
      },
    },
    orderBy: { id: 'asc' },
  });
  expect(events).toEqual([
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000201',
      name: 'published-5',
      capacity: 5,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000202',
      name: 'published-5-second-round',
      capacity: 5,
      occupiedSeats: 0,
      priceCents: 10000,
      status: 'published',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000203',
      name: 'draft-event',
      status: 'draft',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000204',
      name: 'cancelled-event',
      occupiedSeats: 0,
      status: 'cancelled',
    }),
    expect.objectContaining({
      id: '00000000-0000-4000-8000-000000000205',
      name: 'published-old-price',
      occupiedSeats: 1,
      priceCents: 12000,
      status: 'published',
    }),
  ]);
  const tickets = await prisma.ticket.findMany({
    where: {
      id: {
        in: [
          '00000000-0000-4000-8000-000000000211',
          '00000000-0000-4000-8000-000000000212',
          '00000000-0000-4000-8000-000000000213',
          '00000000-0000-4000-8000-000000000214',
          '00000000-0000-4000-8000-000000000215',
          '00000000-0000-4000-8000-000000000216',
          '00000000-0000-4000-8000-000000000217',
          '00000000-0000-4000-8000-000000000218',
        ],
      },
    },
    include: { event: true, paymentJobs: true },
    orderBy: { id: 'asc' },
  });
  expect(tickets).toHaveLength(8);
  expect(tickets.map(({ eventId }) => eventId)).toEqual([
    '00000000-0000-4000-8000-000000000204',
    '00000000-0000-4000-8000-000000000204',
    '00000000-0000-4000-8000-000000000206',
    '00000000-0000-4000-8000-000000000207',
    '00000000-0000-4000-8000-000000000208',
    '00000000-0000-4000-8000-000000000209',
    '00000000-0000-4000-8000-000000000210',
    '00000000-0000-4000-8000-000000000205',
  ]);
  expect(tickets.map(({ status }) => status)).toEqual([
    'cancelled',
    'refunded',
    'pending',
    'pending',
    'pending',
    'pending',
    'pending',
    'confirmed',
  ]);
  expect(
    tickets.slice(2, 7).map(({ paymentJobs }) => paymentJobs[0]?.payload),
  ).toEqual([
    { cardSuffix: '0001' },
    { cardSuffix: '0002' },
    { cardSuffix: '0003' },
    { cardSuffix: '0004' },
    { cardSuffix: '9999' },
  ]);
  expect(
    tickets.slice(2, 7).every(
      ({ event, paymentJobs }) =>
        event.occupiedSeats === 1 &&
        paymentJobs.length === 1 &&
        paymentJobs[0]?.status === 'pending' &&
        paymentJobs[0].attempts === 0 &&
        paymentJobs[0].availableAt.getTime() > Date.now(),
    ),
  ).toBe(true);
  expect(
    [tickets[0], tickets[1], tickets[7]].every(
      ({ paymentJobs }) =>
        paymentJobs.length === 1 &&
        paymentJobs[0]?.status === 'completed',
    ),
  ).toBe(true);
  expect(tickets[7]).toMatchObject({
    priceCents: 10000,
    status: 'confirmed',
  });
}

function validPayload(): {
  name: string;
  startsAt: string;
  location: string;
  capacity: number;
  priceCents: number;
} {
  return {
    name: 'Evento integrado',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    location: 'Local integrado',
    capacity: 10,
    priceCents: 10000,
  };
}
