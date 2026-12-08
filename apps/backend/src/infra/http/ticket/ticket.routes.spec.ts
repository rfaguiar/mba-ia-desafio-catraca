import { describe, expect, test, vi } from 'vitest';
import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import {
  EventNotAvailableError,
  SoldOutError,
  TicketNotFoundError,
} from '../../../domain/ticket/errors.js';
import type { ResolveSessionPrincipal } from '../../../usecase/session/resolve-session.dto.js';
import type {
  ReserveTicketInput,
  ReserveTicketOutput,
} from '../../../usecase/ticket/reserve-ticket.dto.js';
import type {
  GetTicketSummaryInput,
  GetTicketSummaryOutput,
} from '../../../usecase/ticket/get-ticket-summary.dto.js';
import type {
  ListParticipantTicketsOutput,
} from '../../../usecase/ticket/list-participant-tickets.dto.js';
import { ListParticipantTicketsUseCase } from '../../../usecase/ticket/list-participant-tickets.usecase.js';
import { buildFastifyServer } from '../fastify-server.js';
import { SameOriginMiddleware } from '../middleware/same-origin.js';
import type { HttpRequest } from '../types.js';
import { AuthorizeTicketPurchaseUseCase } from '../../../usecase/ticket/authorize-ticket-purchase.usecase.js';
import { GetTicketSummaryHandler } from './get-ticket-summary.handler.js';
import { ListParticipantTicketsHandler } from './list-participant-tickets.handler.js';
import { ReserveTicketProbeHandler } from './reserve-ticket-probe.handler.js';
import { ReserveWebTicketHandler } from './reserve-web-ticket.handler.js';
import { ticketRoutes } from './ticket.routes.js';

const participant: ResolveSessionPrincipal = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'Participante',
  email: 'participant@catraca.local',
  role: 'participant',
};
const organizer: ResolveSessionPrincipal = {
  ...participant,
  id: '123e4567-e89b-42d3-a456-426614174001',
  role: 'organizer',
};
const output: ReserveTicketOutput = {
  ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
  code: 'K8P4N2Q7RT',
  eventId: '3f75f8d8-f3d4-4c6a-a7de-9e8a7a3f4cc1',
  status: 'pending',
  checkedIn: false,
  priceCents: 10_000,
  createdAt: '2027-01-10T18:00:00.000Z',
};

describe('ticket purchase HTTP route', () => {
  test('returns a sanitized pending ticket for the session participant', async () => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>().mockResolvedValue(output),
    };
    const app = buildApp(reserveTicket);

    const response = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      headers: authenticatedHeaders(),
      payload: {
        cardNumber: '4000000000000001',
        participantId: organizer.id,
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toEqual(output);
    expect(reserveTicket.execute).toHaveBeenCalledWith({
      channel: 'web',
      eventId: output.eventId,
      actorId: participant.id,
      cardNumber: '4000000000000001',
    });
    await app.close();
  });

  test.each([
    [{ cardNumber: '400000000000001' }],
    [{ cardNumber: 4000000000000001 }],
    [{}],
  ])('rejects invalid card shape before reservation', async (payload) => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>(),
    };
    const app = buildApp(reserveTicket);

    const response = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      headers: authenticatedHeaders(),
      payload,
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: 'invalid_request' });
    expect(reserveTicket.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('rejects organizers before reading a purchase body', async () => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>(),
    };
    const app = buildApp(reserveTicket);

    const response = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      headers: {
        ...authenticatedHeaders(),
        cookie: 'catraca_session=organizer',
      },
      payload: {},
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'forbidden' });
    expect(reserveTicket.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('requires the authenticated participant and allowed origin', async () => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>(),
    };
    const app = buildApp(reserveTicket);

    const unauthenticated = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      payload: { cardNumber: '4000000000000001' },
    });
    const invalidOrigin = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      headers: {
        ...authenticatedHeaders(),
        origin: 'https://evil.example',
      },
      payload: { cardNumber: '4000000000000001' },
    });

    expect(unauthenticated.statusCode).toBe(401);
    expect(invalidOrigin.statusCode).toBe(403);
    expect(invalidOrigin.json()).toEqual({ error: 'invalid_origin' });
    expect(reserveTicket.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test.each([
    [new EventNotAvailableError(), 404, 'event_not_available'],
    [new SoldOutError(), 409, 'sold_out'],
  ])('maps public reservation failures', async (error, status, code) => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>().mockRejectedValue(error),
    };
    const app = buildApp(reserveTicket);

    const response = await app.inject({
      method: 'POST',
      url: `/api/events/${output.eventId}/purchases`,
      headers: authenticatedHeaders(),
      payload: { cardNumber: '4000000000000001' },
    });

    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: code });
    await app.close();
  });
});

describe('participant ticket list HTTP route', () => {
  test('returns only the sanitized list for the session participant', async () => {
    const listByParticipant = vi.fn().mockResolvedValue([
      {
        ticketId: 'ticket-1',
        code: 'K8P4N2Q7RT',
        status: 'pending',
        priceCents: 10_000,
        createdAt: '2027-01-10T18:00:00.000Z',
        event: {
          id: 'event-1',
          name: 'Jazz no Porão',
          startsAt: '2027-01-20T21:00:00.000Z',
          location: 'Rua das Artes, 100',
          ownerId: 'owner-private',
        },
        participantId: participant.id,
        buyerEmail: participant.email,
        cardSuffix: '0001',
        jobId: 'job-private',
      },
    ]);
    const app = buildListApp(listByParticipant);

    const response = await app.inject({
      method: 'GET',
      url: '/api/me/tickets?participantId=attacker',
      headers: { cookie: 'catraca_session=participant' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      tickets: [
        {
          ticketId: 'ticket-1',
          code: 'K8P4N2Q7RT',
          status: 'pending',
          priceCents: 10_000,
          createdAt: '2027-01-10T18:00:00.000Z',
          event: {
            id: 'event-1',
            name: 'Jazz no Porão',
            startsAt: '2027-01-20T21:00:00.000Z',
            location: 'Rua das Artes, 100',
          },
        },
      ],
    });
    expect(listByParticipant).toHaveBeenCalledWith(participant.id);
    await app.close();
  });

  test('returns an empty collection without fabricating a ticket', async () => {
    const app = buildListApp(vi.fn().mockResolvedValue([]));

    const response = await app.inject({
      method: 'GET',
      url: '/api/me/tickets',
      headers: { cookie: 'catraca_session=participant' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ tickets: [] });
    await app.close();
  });

  test('does not collapse an absent session into an empty collection', async () => {
    const listByParticipant = vi.fn();
    const app = buildListApp(listByParticipant);

    const response = await app.inject({
      method: 'GET',
      url: '/api/me/tickets',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthenticated' });
    expect(listByParticipant).not.toHaveBeenCalled();
    await app.close();
  });

  test('rejects an organizer without querying private tickets', async () => {
    const listByParticipant = vi.fn();
    const app = buildListApp(listByParticipant);

    const response = await app.inject({
      method: 'GET',
      url: '/api/me/tickets',
      headers: { cookie: 'catraca_session=organizer' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'forbidden' });
    expect(listByParticipant).not.toHaveBeenCalled();
    await app.close();
  });
});

describe('ticket preparation probes', () => {
  test('reserves a partner ticket without implicit user identity', async () => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>().mockResolvedValue(output),
    };
    const app = buildProbeApp({ reserveTicket });

    const response = await app.inject({
      method: 'POST',
      url: '/api/f04/reservations',
      payload: {
        eventId: output.eventId,
        buyerEmail: 'Carga@Example.com',
        cardNumber: '4000000000000002',
        participantId: participant.id,
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toEqual(output);
    expect(reserveTicket.execute).toHaveBeenCalledWith({
      channel: 'partner',
      eventId: output.eventId,
      buyerEmail: 'Carga@Example.com',
      cardNumber: '4000000000000002',
    });
    await app.close();
  });

  test('validates probe shape before attempting an event lookup', async () => {
    const reserveTicket = {
      execute: vi.fn<ExecuteReserveTicket>(),
    };
    const app = buildProbeApp({ reserveTicket });

    const response = await app.inject({
      method: 'POST',
      url: '/api/f04/reservations',
      payload: {
        eventId: 'missing',
        buyerEmail: 'invalid',
        cardNumber: '40000000000001',
      },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: 'invalid_request' });
    expect(reserveTicket.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('returns and sanitizes a ticket observation', async () => {
    const getTicketSummary = {
      execute: vi.fn<ExecuteGetTicketSummary>().mockResolvedValue(output),
    };
    const app = buildProbeApp({ getTicketSummary });

    const response = await app.inject({
      method: 'GET',
      url: `/api/f04/tickets/${output.ticketId}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(output);
    expect(getTicketSummary.execute).toHaveBeenCalledWith({
      ticketId: output.ticketId,
    });
    await app.close();
  });

  test('maps a missing ticket observation', async () => {
    const getTicketSummary = {
      execute: vi.fn<ExecuteGetTicketSummary>().mockRejectedValue(
        new TicketNotFoundError(),
      ),
    };
    const app = buildProbeApp({ getTicketSummary });

    const response = await app.inject({
      method: 'GET',
      url: `/api/f04/tickets/${output.ticketId}`,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'not_found' });
    await app.close();
  });
});

function buildApp(
  reserveTicket: { execute: ExecuteReserveTicket },
) {
  return buildFastifyServer({
    routes: ticketRoutes({
      reserveWebTicketHandler: new ReserveWebTicketHandler(
        reserveTicket,
        new AuthorizeTicketPurchaseUseCase(),
      ),
    }),
    sessionAuthentication: {
      authenticate: async (request: HttpRequest) => {
        const cookie = request.headers['cookie'];
        if (typeof cookie !== 'string') throw new UnauthenticatedError();
        if (cookie.includes('organizer')) return organizer;
        if (cookie.includes('participant')) return participant;
        throw new UnauthenticatedError();
      },
    },
    sameOrigin: new SameOriginMiddleware('http://127.0.0.1:3000'),
    logger: { level: 'error' },
  });
}

function buildProbeApp(overrides: {
  reserveTicket?: { execute: ExecuteReserveTicket };
  getTicketSummary?: { execute: ExecuteGetTicketSummary };
}) {
  const reserveTicket = overrides.reserveTicket ?? {
    execute: vi.fn<ExecuteReserveTicket>().mockResolvedValue(output),
  };
  const getTicketSummary = overrides.getTicketSummary ?? {
    execute: vi.fn<ExecuteGetTicketSummary>().mockResolvedValue(output),
  };
  return buildFastifyServer({
    routes: ticketRoutes({
      reserveTicketProbeHandler: new ReserveTicketProbeHandler(
        reserveTicket,
      ),
      getTicketSummaryHandler: new GetTicketSummaryHandler(
        getTicketSummary,
      ),
    }),
    logger: { level: 'error' },
  });
}

function buildListApp(
  listByParticipant: (
    participantId: string,
  ) => Promise<ListParticipantTicketsOutput['tickets']>,
) {
  return buildFastifyServer({
    routes: ticketRoutes({
      listParticipantTicketsHandler: new ListParticipantTicketsHandler(
        new ListParticipantTicketsUseCase({ listByParticipant }),
      ),
    }),
    sessionAuthentication: {
      authenticate: async (request: HttpRequest) => {
        const cookie = request.headers['cookie'];
        if (typeof cookie !== 'string') throw new UnauthenticatedError();
        if (cookie.includes('organizer')) return organizer;
        if (cookie.includes('participant')) return participant;
        throw new UnauthenticatedError();
      },
    },
    logger: { level: 'error' },
  });
}

function authenticatedHeaders(): Record<string, string> {
  return {
    cookie: 'catraca_session=participant',
    origin: 'http://127.0.0.1:3000',
  };
}

type ExecuteReserveTicket = (
  input: ReserveTicketInput,
) => Promise<ReserveTicketOutput>;
type ExecuteGetTicketSummary = (
  input: GetTicketSummaryInput,
) => Promise<GetTicketSummaryOutput>;
