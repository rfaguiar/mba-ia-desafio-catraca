import { describe, expect, test, vi } from 'vitest';
import { config } from '../../../config/env.js';
import {
  EventNotAvailableError,
  SoldOutError,
} from '../../../domain/ticket/errors.js';
import { CreatePartnerPurchaseUseCase } from '../../../usecase/partner/create-partner-purchase.usecase.js';
import { GetPartnerTicketUseCase } from '../../../usecase/partner/get-partner-ticket.usecase.js';
import { ListPartnerEventsUseCase } from '../../../usecase/partner/list-partner-events.usecase.js';
import type {
  ReserveTicketInput,
  ReserveTicketOutput,
} from '../../../usecase/ticket/reserve-ticket.dto.js';
import { buildFastifyServer } from '../fastify-server.js';
import { PartnerApiKeyMiddleware } from '../middleware/partner-api-key.js';
import { CreatePurchaseHandler } from './create-purchase.handler.js';
import { ListEventsHandler } from './list-events.handler.js';
import { GetTicketHandler } from './get-ticket.handler.js';
import { partnerRoutes } from './partner.routes.js';

const apiKey = config.partnerApiKey;
const event = {
  id: '9d75a8aa-9a2d-4a93-89f4-7522e4ef08dd',
  name: 'Jazz no Porão',
  startsAt: '2026-12-20T21:00:00.000Z',
  priceCents: 10000,
  availableSeats: 8,
};
type ReserveTicketExecution = (
  input: ReserveTicketInput,
) => Promise<ReserveTicketOutput>;

describe('partner event HTTP route', () => {
  test('returns the exact public event array', async () => {
    const app = buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/events',
      headers: { 'x-api-key': apiKey },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([event]);
    await app.close();
  });

  test('requires the API key before querying the catalog', async () => {
    const listPublished = vi.fn().mockResolvedValue([event]);
    const app = buildApp(listPublished);

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/events',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthorized' });
    expect(listPublished).not.toHaveBeenCalled();
    await app.close();
  });

  test('does not expose internal catalog validation failures', async () => {
    const app = buildApp(
      vi.fn().mockResolvedValue([{ ...event, availableSeats: -1 }]),
    );

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/events',
      headers: { 'x-api-key': apiKey },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'internal_error' });
    await app.close();
  });
});

describe('partner ticket HTTP route', () => {
  test('returns the exact five-field ticket projection for either channel', async () => {
    const app = buildTicketApp({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/tickets/51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      headers: { 'x-api-key': apiKey },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: event.id,
      status: 'confirmed',
      checkedIn: false,
    });
    await app.close();
  });

  test.each(['missing', '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70'])(
    'maps an absent or invalid ticket id to the public 404 for %s',
    async (ticketId) => {
      const getById = vi.fn().mockResolvedValue(null);
      const app = buildTicketApp(undefined, getById);

      const response = await app.inject({
        method: 'GET',
        url: `/api/partner/tickets/${ticketId}`,
        headers: { 'x-api-key': apiKey },
      });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: 'ticket_not_found' });
      if (ticketId === 'missing') expect(getById).not.toHaveBeenCalled();
      await app.close();
    },
  );

  test('requires the API key before validating or querying the ticket id', async () => {
    const getById = vi.fn();
    const app = buildTicketApp(undefined, getById);

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/tickets/missing',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthorized' });
    expect(getById).not.toHaveBeenCalled();
    await app.close();
  });

  test('does not expose internal ticket validation failures', async () => {
    const getById = vi.fn().mockResolvedValue({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: event.id,
      status: 'unexpected',
      checkedIn: false,
    });
    const app = buildTicketApp(undefined, getById);

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/tickets/51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      headers: { 'x-api-key': apiKey },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'internal_error' });
    await app.close();
  });
});

describe('partner purchase HTTP route', () => {
  test('returns the exact pending tuple after the shared reservation', async () => {
    const execute = vi.fn<ReserveTicketExecution>().mockResolvedValue({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      eventId: event.id,
      status: 'pending',
      checkedIn: false,
      priceCents: 10000,
      createdAt: '2026-12-20T20:00:00.000Z',
    });
    const app = buildPurchaseApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: `/api/partner/events/${event.id}/purchases`,
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
      },
      payload: {
        buyerEmail: 'Ana@Example.COM',
        cardNumber: '4000000000000001',
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toEqual({
      ticketId: '51d1d5d9-cfa8-4dbb-a9f7-a1263c3fef70',
      code: 'K8P4N2Q7RT',
      status: 'pending',
    });
    expect(execute).toHaveBeenCalledWith({
      eventId: event.id,
      channel: 'partner',
      buyerEmail: 'ana@example.com',
      cardNumber: '4000000000000001',
    });
    await app.close();
  });

  test('requires the key before malformed JSON and resource lookup', async () => {
    const execute = vi.fn<ReserveTicketExecution>();
    const app = buildPurchaseApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/partner/events/missing/purchases',
      headers: { 'content-type': 'application/json' },
      payload: '{"buyerEmail":',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthorized' });
    expect(execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('returns invalid_request before resource lookup', async () => {
    const execute = vi.fn<ReserveTicketExecution>();
    const app = buildPurchaseApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/partner/events/missing/purchases',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
      },
      payload: { buyerEmail: 'invalid' },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({ error: 'invalid_request' });
    expect(execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('maps a malformed event id after a valid body to unavailable', async () => {
    const execute = vi.fn();
    const app = buildPurchaseApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/partner/events/missing/purchases',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
      },
      payload: {
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000001',
      },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'event_not_available' });
    expect(execute).not.toHaveBeenCalled();
    await app.close();
  });

  test.each([
    [new EventNotAvailableError(), 404, 'event_not_available'],
    [new SoldOutError(), 409, 'sold_out'],
  ])(
    'maps shared reservation failure to the partner response',
    async (failure, status, error) => {
      const app = buildPurchaseApp(
        vi.fn<ReserveTicketExecution>().mockRejectedValue(failure),
      );

      const response = await app.inject({
        method: 'POST',
        url: `/api/partner/events/${event.id}/purchases`,
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
        },
        payload: {
          buyerEmail: 'ana@example.com',
          cardNumber: '4000000000000001',
        },
      });

      expect(response.statusCode).toBe(status);
      expect(response.json()).toEqual({ error });
      await app.close();
    },
  );

  test('sanitizes an internal failure from response and operational log', async () => {
    const lines: string[] = [];
    const execute = vi.fn().mockRejectedValue(
      new Error(
        [
          'postgresql://catraca:catraca@database/catraca',
          apiKey,
          'ana@example.com',
          '4000000000000004',
        ].join(' '),
      ),
    );
    const app = buildFastifyServer({
      routes: partnerRoutes({
        createPurchaseHandler: new CreatePurchaseHandler({ execute }),
      }),
      partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
      logger: {
        level: 'info',
        stream: {
          write(message) {
            lines.push(message);
          },
        },
      },
    });

    const response = await app.inject({
      method: 'POST',
      url: [
        `/api/partner/events/${event.id}`,
        '/purchases?cardNumber=4000000000000004&',
        `apiKey=${encodeURIComponent(apiKey)}`,
      ].join(''),
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
      },
      payload: {
        buyerEmail: 'ana@example.com',
        cardNumber: '4000000000000004',
      },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'internal_error' });
    const exposed = `${JSON.stringify(
      Object.entries(response.headers),
    )} ${response.body} ${lines.join('')}`.toLowerCase();
    expect(exposed).not.toContain('catraca:catraca');
    expect(exposed).not.toContain(apiKey.toLowerCase());
    expect(exposed).not.toContain('ana@example.com');
    expect(exposed).not.toContain('4000000000000004');
    expect(exposed).not.toContain('stack');
    expect(lines.join('')).toContain('"reqId"');
    expect(lines.join('')).toContain(
      '/api/partner/events/:eventId/purchases',
    );
    await app.close();
  });
});

function buildApp(
  listPublished = vi.fn().mockResolvedValue([event]),
) {
  const listPartnerEvents = new ListPartnerEventsUseCase({
    listPublished,
  });
  return buildFastifyServer({
    routes: partnerRoutes({
      listEventsHandler: new ListEventsHandler(listPartnerEvents),
    }),
    partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
    logger: { level: 'error' },
  });
}

function buildTicketApp(
  ticket?: { ticketId: string },
  getById = vi.fn().mockImplementation(async (ticketId: string) =>
    ticket
      ? {
          ticketId,
          code: 'K8P4N2Q7RT',
          eventId: event.id,
          status: 'confirmed' as const,
          checkedIn: false,
        }
      : null,
  ),
) {
  const getPartnerTicket = new GetPartnerTicketUseCase({ getById });
  return buildFastifyServer({
    routes: partnerRoutes({
      getTicketHandler: new GetTicketHandler(getPartnerTicket),
    }),
    partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
    logger: { level: 'error' },
  });
}

function buildPurchaseApp(execute: ReserveTicketExecution) {
  const createPartnerPurchase = new CreatePartnerPurchaseUseCase({ execute });
  return buildFastifyServer({
    routes: partnerRoutes({
      createPurchaseHandler: new CreatePurchaseHandler(createPartnerPurchase),
    }),
    partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
    logger: { level: 'error' },
  });
}
