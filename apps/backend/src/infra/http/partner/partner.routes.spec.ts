import { describe, expect, test, vi } from 'vitest';
import { config } from '../../../config/env.js';
import { GetPartnerTicketUseCase } from '../../../usecase/partner/get-partner-ticket.usecase.js';
import { ListPartnerEventsUseCase } from '../../../usecase/partner/list-partner-events.usecase.js';
import { buildFastifyServer } from '../fastify-server.js';
import { PartnerApiKeyMiddleware } from '../middleware/partner-api-key.js';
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
