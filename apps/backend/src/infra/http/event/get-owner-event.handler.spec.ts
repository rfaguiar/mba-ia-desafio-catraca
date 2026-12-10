import { describe, expect, test, vi } from 'vitest';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../../../domain/_shared/errors.js';
import {
  CapacityBelowOccupiedError,
  EventNotFoundError,
  EventNotOperableError,
  EventStartNotInFutureError,
} from '../../../domain/event/errors.js';
import type {
  GetOwnerEventInput,
  GetOwnerEventOutput,
} from '../../../usecase/event/get-owner-event.dto.js';
import type {
  PublishEventInput,
  PublishEventOutput,
} from '../../../usecase/event/publish-event.dto.js';
import type { ResolveSessionPrincipal } from '../../../usecase/session/resolve-session.dto.js';
import { AuthorizeEventMutationUseCase } from '../../../usecase/event/authorize-event-mutation.usecase.js';
import type {
  UpdateEventInput,
  UpdateEventOutput,
} from '../../../usecase/event/update-event.dto.js';
import { buildFastifyServer } from '../fastify-server.js';
import { SameOriginMiddleware } from '../middleware/same-origin.js';
import type { HttpRequest } from '../types.js';
import { GetOwnerEventHandler } from './get-owner-event.handler.js';
import { PublishEventHandler } from './publish-event.handler.js';
import { UpdateEventHandler } from './update-event.handler.js';
import { eventRoutes } from './event.routes.js';

const eventId = '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd';
const organizer: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer',
};
const participant = { ...organizer, role: 'participant' as const };
const eventOutput = {
  id: eventId,
  name: 'Jazz no Porão',
  startsAt: '2027-01-20T21:00:00.000Z',
  location: 'Rua das Artes, 100',
  capacity: 10,
  occupiedSeats: 3,
  availableSeats: 7,
  priceCents: 10000,
  status: 'published' as const,
  cancelledAt: null,
  refundedCount: 0,
  isEditable: true,
  isPublishable: false,
  canSell: true,
  canCheckIn: true,
  managementUrl: `/organizer/events/${eventId}`,
};

describe('event management HTTP routes', () => {
  test('returns the owned detail through the stable URL', async () => {
    const getOwnerEvent = {
      execute: vi.fn<ExecuteGetOwnerEvent>().mockResolvedValue(eventOutput),
    };
    const app = buildApp({ getOwnerEvent });

    const response = await app.inject({
      method: 'GET',
      url: `/api/organizer/events/${eventId}`,
      headers: { cookie: 'catraca_session=organizer' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(eventOutput);
    expect(getOwnerEvent.execute).toHaveBeenCalledWith({
      principal: organizer,
      eventId,
    });
    await app.close();
  });

  test.each(['foreign-id', 'event-inexistente'])(
    'masks %s detail without partial event data',
    async (hiddenId) => {
      const getOwnerEvent = {
        execute: vi
          .fn<ExecuteGetOwnerEvent>()
          .mockRejectedValue(new EventNotFoundError()),
      };
      const app = buildApp({ getOwnerEvent });

      const response = await app.inject({
        method: 'GET',
        url: `/api/organizer/events/${hiddenId}`,
        headers: { cookie: 'catraca_session=organizer' },
      });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: 'not_found' });
      expect(response.body).not.toMatch(/Jazz|Rua|10000|3/u);
      expect(getOwnerEvent.execute).toHaveBeenCalledWith({
        principal: organizer,
        eventId: hiddenId,
      });
      await app.close();
    },
  );

  test('updates an owned event and returns the complete DTO', async () => {
    const updateEvent = {
      execute: vi.fn<ExecuteUpdateEvent>().mockResolvedValue({
        ...eventOutput,
        capacity: 12,
        availableSeats: 9,
      }),
    };
    const app = buildApp({ updateEvent });

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/organizer/events/${eventId}`,
      headers: authenticatedHeaders(),
      payload: { capacity: 12 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      capacity: 12,
      occupiedSeats: 3,
      availableSeats: 9,
    });
    expect(updateEvent.execute).toHaveBeenCalledWith({
      principal: organizer,
      eventId,
      capacity: 12,
    });
    await app.close();
  });

  test.each([{}, { ownerId: organizer.id }])(
    'rejects empty or forged update body',
    async (payload) => {
      const updateEvent = { execute: vi.fn<ExecuteUpdateEvent>() };
      const app = buildApp({ updateEvent });

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/organizer/events/${eventId}`,
        headers: authenticatedHeaders(),
        payload,
      });

      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({
        error: 'invalid_request',
        fields: expect.any(Object),
      });
      expect(updateEvent.execute).not.toHaveBeenCalled();
      await app.close();
    },
  );

  test.each([
    [
      'participant',
      'catraca_session=participant',
      eventId,
      403,
      'forbidden',
    ],
    [
      'organizer',
      'catraca_session=organizer',
      'event-inexistente',
      404,
      'not_found',
    ],
  ])(
    'rejects %s authorization before parsing an invalid update body',
    async (_label, cookie, pathEventId, status, error) => {
      const updateEvent = { execute: vi.fn<ExecuteUpdateEvent>() };
      const app = buildApp({ updateEvent });

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/organizer/events/${pathEventId}`,
        headers: {
          cookie,
          origin: 'http://127.0.0.1:3000',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(status);
      expect(response.json()).toEqual({ error });
      expect(updateEvent.execute).not.toHaveBeenCalled();
      await app.close();
    },
  );

  test('returns the occupied minimum for a rejected capacity', async () => {
    const updateEvent = {
      execute: vi
        .fn<ExecuteUpdateEvent>()
        .mockRejectedValue(new CapacityBelowOccupiedError(3)),
    };
    const app = buildApp({ updateEvent });

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/organizer/events/${eventId}`,
      headers: authenticatedHeaders(),
      payload: { capacity: 2 },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      error: 'capacity_below_occupied',
      minCapacity: 3,
    });
    await app.close();
  });

  test('maps past update atomically to the stable error', async () => {
    const updateEvent = {
      execute: vi
        .fn<ExecuteUpdateEvent>()
        .mockRejectedValue(new EventStartNotInFutureError()),
    };
    const app = buildApp({ updateEvent });

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/organizer/events/${eventId}`,
      headers: authenticatedHeaders(),
      payload: {
        name: 'Nao persistir',
        startsAt: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({
      error: 'event_start_not_in_future',
    });
    await app.close();
  });

  test('publishes a draft explicitly', async () => {
    const publishEvent = {
      execute: vi.fn<ExecutePublishEvent>().mockResolvedValue(eventOutput),
    };
    const app = buildApp({ publishEvent });

    const response = await app.inject({
      method: 'POST',
      url: `/api/organizer/events/${eventId}/publish`,
      headers: authenticatedHeaders(),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(eventOutput);
    expect(publishEvent.execute).toHaveBeenCalledWith({
      principal: organizer,
      eventId,
    });
    await app.close();
  });

  test('rejects repeated or cancelled publication neutrally', async () => {
    const publishEvent = {
      execute: vi
        .fn<ExecutePublishEvent>()
        .mockRejectedValue(new EventNotOperableError()),
    };
    const app = buildApp({ publishEvent });

    const response = await app.inject({
      method: 'POST',
      url: `/api/organizer/events/${eventId}/publish`,
      headers: authenticatedHeaders(),
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: 'event_not_operable' });
    await app.close();
  });

  test('masks a foreign publication as not_found', async () => {
    const publishEvent = {
      execute: vi
        .fn<ExecutePublishEvent>()
        .mockRejectedValue(new EventNotFoundError()),
    };
    const app = buildApp({ publishEvent });

    const response = await app.inject({
      method: 'POST',
      url: `/api/organizer/events/foreign-id/publish`,
      headers: authenticatedHeaders(),
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'not_found' });
    await app.close();
  });

  test('rejects participant and visitor before management data', async () => {
    const getOwnerEvent = {
      execute: vi
        .fn<ExecuteGetOwnerEvent>()
        .mockRejectedValue(new ForbiddenError()),
    };
    const app = buildApp({ getOwnerEvent });
    const forbidden = await app.inject({
      method: 'GET',
      url: `/api/organizer/events/${eventId}`,
      headers: { cookie: 'catraca_session=participant' },
    });
    const unauthenticated = await app.inject({
      method: 'GET',
      url: `/api/organizer/events/${eventId}`,
    });

    expect(forbidden.statusCode).toBe(403);
    expect(unauthenticated.statusCode).toBe(401);
    expect(forbidden.json()).toEqual({ error: 'forbidden' });
    expect(unauthenticated.json()).toEqual({ error: 'unauthenticated' });
    await app.close();
  });

  test.each([
    ['PATCH', `/api/organizer/events/${eventId}`, { name: 'Novo' }],
    ['POST', `/api/organizer/events/${eventId}/publish`, undefined],
  ])('rejects invalid origin for %s mutation', async (
    method,
    url,
    payload,
  ) => {
    const updateEvent = { execute: vi.fn<ExecuteUpdateEvent>() };
    const publishEvent = { execute: vi.fn<ExecutePublishEvent>() };
    const app = buildApp({ updateEvent, publishEvent });

    const response = await app.inject({
      method: method as 'PATCH' | 'POST',
      url,
      headers: {
        ...authenticatedHeaders(),
        origin: 'https://evil.example',
      },
      ...(payload ? { payload } : {}),
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'invalid_origin' });
    expect(updateEvent.execute).not.toHaveBeenCalled();
    expect(publishEvent.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('returns unauthenticated before validating origin for a visitor', async () => {
    const updateEvent = { execute: vi.fn<ExecuteUpdateEvent>() };
    const app = buildApp({ updateEvent });

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/organizer/events/${eventId}`,
      headers: { origin: 'https://evil.example' },
      payload: { name: 'Novo' },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthenticated' });
    expect(updateEvent.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test.each([
    ['GET', undefined],
    ['PATCH', { name: 'Novo' }],
    ['POST', undefined],
  ])(
    'handles malformed organizer IDs before shape parsing for %s',
    async (method, payload) => {
      const notFound = new EventNotFoundError();
      const getOwnerEvent = {
        execute: vi.fn<ExecuteGetOwnerEvent>().mockRejectedValue(notFound),
      };
      const updateEvent = {
        execute: vi.fn<ExecuteUpdateEvent>().mockRejectedValue(notFound),
      };
      const publishEvent = {
        execute: vi.fn<ExecutePublishEvent>().mockRejectedValue(notFound),
      };
      const app = buildApp({
        getOwnerEvent,
        updateEvent,
        publishEvent,
      });
      const path = method === 'POST'
        ? '/api/organizer/events/event-inexistente/publish'
        : '/api/organizer/events/event-inexistente';

      const response = await app.inject({
        method: method as 'GET' | 'PATCH' | 'POST',
        url: path,
        headers: authenticatedHeaders(),
        ...(payload ? { payload } : {}),
      });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: 'not_found' });
      if (method === 'PATCH') {
        expect(updateEvent.execute).not.toHaveBeenCalled();
      } else if (method === 'GET') {
        expect(getOwnerEvent.execute).toHaveBeenCalledWith({
          principal: organizer,
          eventId: 'event-inexistente',
        });
      } else {
        expect(publishEvent.execute).toHaveBeenCalledWith({
          principal: organizer,
          eventId: 'event-inexistente',
        });
      }
      await app.close();
    },
  );

  test.each([
    ['GET', undefined],
    ['PATCH', { name: 'Novo' }],
    ['POST', undefined],
  ])(
    'preserves participant %s authorization for malformed IDs',
    async (method, payload) => {
      const forbidden = new ForbiddenError();
      const getOwnerEvent = {
        execute: vi.fn<ExecuteGetOwnerEvent>().mockRejectedValue(forbidden),
      };
      const updateEvent = {
        execute: vi.fn<ExecuteUpdateEvent>().mockRejectedValue(forbidden),
      };
      const publishEvent = {
        execute: vi.fn<ExecutePublishEvent>().mockRejectedValue(forbidden),
      };
      const app = buildApp({
        getOwnerEvent,
        updateEvent,
        publishEvent,
      });
      const path = method === 'POST'
        ? '/api/organizer/events/event-inexistente/publish'
        : '/api/organizer/events/event-inexistente';

      const response = await app.inject({
        method: method as 'GET' | 'PATCH' | 'POST',
        url: path,
        headers: {
          cookie: 'catraca_session=participant',
          origin: 'http://127.0.0.1:3000',
        },
        ...(payload ? { payload } : {}),
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: 'forbidden' });
      if (method === 'PATCH') {
        expect(updateEvent.execute).not.toHaveBeenCalled();
      } else if (method === 'GET') {
        expect(getOwnerEvent.execute).toHaveBeenCalledWith({
          principal: participant,
          eventId: 'event-inexistente',
        });
      } else {
        expect(publishEvent.execute).toHaveBeenCalledWith({
          principal: participant,
          eventId: 'event-inexistente',
        });
      }
      await app.close();
    },
  );
});

function buildApp(overrides: {
  getOwnerEvent?: { execute: ExecuteGetOwnerEvent };
  updateEvent?: { execute: ExecuteUpdateEvent };
  publishEvent?: { execute: ExecutePublishEvent };
} = {}) {
  const getOwnerEvent = overrides.getOwnerEvent ?? {
    execute: vi
      .fn<ExecuteGetOwnerEvent>()
      .mockResolvedValue(eventOutput),
  };
  const updateEvent = overrides.updateEvent ?? {
    execute: vi
      .fn<ExecuteUpdateEvent>()
      .mockResolvedValue(eventOutput),
  };
  const publishEvent = overrides.publishEvent ?? {
    execute: vi
      .fn<ExecutePublishEvent>()
      .mockResolvedValue(eventOutput),
  };
  return buildFastifyServer({
    routes: eventRoutes({
      createEventHandler: { handle: async () => ({ status: 201 }) },
      listOwnerEventsHandler: { handle: async () => ({ status: 200 }) },
      getOwnerEventHandler: new GetOwnerEventHandler(getOwnerEvent),
      updateEventHandler: new UpdateEventHandler(
        updateEvent,
        new AuthorizeEventMutationUseCase(),
      ),
      publishEventHandler: new PublishEventHandler(publishEvent),
      listPublicEventsHandler: {
        handle: async () => ({ status: 200, body: [] }),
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

type ExecuteGetOwnerEvent = (
  input: GetOwnerEventInput,
) => Promise<GetOwnerEventOutput>;
type ExecuteUpdateEvent = (
  input: UpdateEventInput,
) => Promise<UpdateEventOutput>;
type ExecutePublishEvent = (
  input: PublishEventInput,
) => Promise<PublishEventOutput>;
