import { describe, expect, test, vi } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../../domain/_shared/errors.js';
import { EventStartNotInFutureError } from '../../../domain/event/errors.js';
import type {
  CreateEventInput,
  CreateEventOutput,
} from '../../../usecase/event/create-event.dto.js';
import type {
  ListOwnerEventsInput,
  ListOwnerEventsOutput,
} from '../../../usecase/event/list-owner-events.dto.js';
import type { ResolveSessionPrincipal } from '../../../usecase/session/resolve-session.dto.js';
import { AuthorizeEventMutationUseCase } from '../../../usecase/event/authorize-event-mutation.usecase.js';
import { buildFastifyServer } from '../fastify-server.js';
import { SameOriginMiddleware } from '../middleware/same-origin.js';
import type { HttpRequest } from '../types.js';
import { CreateEventHandler } from './create-event.handler.js';
import { eventRoutes } from './event.routes.js';
import { ListOwnerEventsHandler } from './list-owner-events.handler.js';

const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};
const participant = { ...organizer, role: 'participant' as const };
const eventOutput = {
  id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
  name: 'Jazz no Porão',
  startsAt: '2027-01-20T21:00:00.000Z',
  location: 'Rua das Artes, 100',
  capacity: 80,
  occupiedSeats: 0,
  availableSeats: 80,
  priceCents: 10000,
  status: 'draft' as const,
  cancelledAt: null,
  refundedCount: 0,
  isEditable: true,
  isPublishable: true,
  canSell: false,
  canCheckIn: false,
  managementUrl:
    '/organizer/events/9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
};

describe('event creation and owner-list HTTP routes', () => {
  test('exposes the published catalog without authentication', async () => {
    const app = buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/events',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      expect.objectContaining({
        id: eventOutput.id,
        availableSeats: eventOutput.availableSeats,
      }),
    ]);
    await app.close();
  });

  test('creates a draft for the authenticated organizer', async () => {
    const createEvent = {
      execute: vi
        .fn<ExecuteCreateEvent>()
        .mockResolvedValue(eventOutput),
    };
    const app = buildApp({ createEvent });

    const response = await app.inject({
      method: 'POST',
      url: '/api/organizer/events',
      headers: authenticatedHeaders(),
      payload: {
        name: '  Jazz no Porão  ',
        startsAt: '2027-01-20T21:00:00.000Z',
        location: '  Rua das Artes, 100  ',
        capacity: 80,
        priceCents: 10000,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual(eventOutput);
    expect(createEvent.execute).toHaveBeenCalledWith({
      principal: organizer,
      name: 'Jazz no Porão',
      startsAt: '2027-01-20T21:00:00.000Z',
      location: 'Rua das Artes, 100',
      capacity: 80,
      priceCents: 10000,
    });
    await app.close();
  });

  test.each([
    [{ startsAt: eventOutput.startsAt, location: 'Local', capacity: 10, priceCents: 100 }],
    [{ name: 'Evento', startsAt: eventOutput.startsAt, location: 'Local', capacity: 0, priceCents: 100 }],
    [{ name: 'Evento', startsAt: eventOutput.startsAt, location: 'Local', capacity: 10, priceCents: 0 }],
  ])('rejects invalid creation shape before the use case', async (payload) => {
    const createEvent = { execute: vi.fn<ExecuteCreateEvent>() };
    const app = buildApp({ createEvent });

    const response = await app.inject({
      method: 'POST',
      url: '/api/organizer/events',
      headers: authenticatedHeaders(),
      payload,
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: 'invalid_request',
      fields: expect.any(Object),
    });
    expect(createEvent.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('rejects a participant before parsing an invalid creation body', async () => {
    const createEvent = { execute: vi.fn<ExecuteCreateEvent>() };
    const app = buildApp({ createEvent });

    const response = await app.inject({
      method: 'POST',
      url: '/api/organizer/events',
      headers: {
        cookie: 'catraca_session=participant',
        origin: 'http://127.0.0.1:3000',
      },
      payload: {},
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'forbidden' });
    expect(createEvent.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('maps a past start to the stable domain response', async () => {
    const createEvent = {
      execute: vi
        .fn<ExecuteCreateEvent>()
        .mockRejectedValue(new EventStartNotInFutureError()),
    };
    const app = buildApp({ createEvent });

    const response = await app.inject({
      method: 'POST',
      url: '/api/organizer/events',
      headers: authenticatedHeaders(),
      payload: validPayload(),
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({
      error: 'event_start_not_in_future',
    });
    await app.close();
  });

  test('lists only through the owner query use case', async () => {
    const listOwnerEvents = {
      execute: vi
        .fn<ExecuteListOwnerEvents>()
        .mockResolvedValue([eventOutput]),
    };
    const app = buildApp({ listOwnerEvents });

    const response = await app.inject({
      method: 'GET',
      url: '/api/organizer/events',
      headers: { cookie: 'catraca_session=organizer' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([eventOutput]);
    expect(listOwnerEvents.execute).toHaveBeenCalledWith({
      principal: organizer,
    });
    await app.close();
  });

  test('rejects a visitor before loading events', async () => {
    const app = buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/organizer/events',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthenticated' });
    await app.close();
  });

  test('maps a participant refusal without event data', async () => {
    const listOwnerEvents = {
      execute: vi
        .fn<ExecuteListOwnerEvents>()
        .mockRejectedValue(new ForbiddenError()),
    };
    const app = buildApp({ listOwnerEvents });

    const response = await app.inject({
      method: 'GET',
      url: '/api/organizer/events',
      headers: { cookie: 'catraca_session=participant' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'forbidden' });
    await app.close();
  });

  test('rejects an invalid origin before creation', async () => {
    const createEvent = { execute: vi.fn<ExecuteCreateEvent>() };
    const app = buildApp({ createEvent });

    const response = await app.inject({
      method: 'POST',
      url: '/api/organizer/events',
      headers: {
        ...authenticatedHeaders(),
        origin: 'https://evil.example',
      },
      payload: validPayload(),
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'invalid_origin' });
    expect(createEvent.execute).not.toHaveBeenCalled();
    await app.close();
  });
});

function buildApp(overrides: {
  createEvent?: { execute: ExecuteCreateEvent };
  listOwnerEvents?: { execute: ExecuteListOwnerEvents };
} = {}) {
  const createEvent = overrides.createEvent ?? {
    execute: vi.fn<ExecuteCreateEvent>().mockResolvedValue(eventOutput),
  };
  const listOwnerEvents = overrides.listOwnerEvents ?? {
    execute: vi.fn<ExecuteListOwnerEvents>().mockResolvedValue([eventOutput]),
  };
  return buildFastifyServer({
    routes: eventRoutes({
      createEventHandler: new CreateEventHandler(
        createEvent,
        new AuthorizeEventMutationUseCase(),
      ),
      listOwnerEventsHandler: new ListOwnerEventsHandler(listOwnerEvents),
      getOwnerEventHandler: { handle: async () => ({ status: 200 }) },
      updateEventHandler: { handle: async () => ({ status: 200 }) },
      publishEventHandler: { handle: async () => ({ status: 200 }) },
      listPublicEventsHandler: {
        handle: async () => ({
          status: 200,
          body: [
            {
              id: eventOutput.id,
              name: eventOutput.name,
              startsAt: eventOutput.startsAt,
              location: eventOutput.location,
              priceCents: eventOutput.priceCents,
              availableSeats: eventOutput.availableSeats,
            },
          ],
        }),
      },
    }),
    sessionAuthentication: {
      authenticate: async (request: HttpRequest) => {
        const cookie = request.headers['cookie'];
        if (typeof cookie !== 'string') throw new UnauthenticatedError();
        if (cookie.includes('participant')) return participant;
        return organizer;
      },
    },
    sameOrigin: new SameOriginMiddleware('http://127.0.0.1:3000'),
    logger: { level: 'error' },
  });
}

function authenticatedHeaders(): Record<string, string> {
  return {
    cookie: 'catraca_session=organizer',
    origin: 'http://127.0.0.1:3000',
  };
}

function validPayload() {
  return {
    name: 'Jazz no Porão',
    startsAt: '2027-01-20T21:00:00.000Z',
    location: 'Rua das Artes, 100',
    capacity: 80,
    priceCents: 10000,
  };
}

type ExecuteCreateEvent = (
  input: CreateEventInput,
) => Promise<CreateEventOutput>;
type ExecuteListOwnerEvents = (
  input: ListOwnerEventsInput,
) => Promise<ListOwnerEventsOutput>;
