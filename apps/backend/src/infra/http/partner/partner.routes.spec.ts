import { describe, expect, test, vi } from 'vitest';
import { config } from '../../../config/env.js';
import { ListPartnerEventsUseCase } from '../../../usecase/partner/list-partner-events.usecase.js';
import { buildFastifyServer } from '../fastify-server.js';
import { PartnerApiKeyMiddleware } from '../middleware/partner-api-key.js';
import { ListEventsHandler } from './list-events.handler.js';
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
