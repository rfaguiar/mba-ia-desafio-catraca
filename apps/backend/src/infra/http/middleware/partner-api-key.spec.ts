import { describe, expect, test, vi } from 'vitest';
import { PartnerUnauthorizedError } from '../../../domain/partner/errors.js';
import { buildFastifyServer } from '../fastify-server.js';
import type { HttpRequest } from '../types.js';
import { PartnerApiKeyMiddleware } from './partner-api-key.js';

const apiKey = 'catraca-local-partner-api-key-v1';

function request(
  value: string | string[] | undefined,
): HttpRequest {
  return {
    method: 'GET',
    path: '/api/partner/events',
    params: {},
    query: {},
    headers: value === undefined ? {} : { 'x-api-key': value },
    body: undefined,
  };
}

describe('PartnerApiKeyMiddleware', () => {
  test('authorizes only the exact configured header value', () => {
    const middleware = new PartnerApiKeyMiddleware(apiKey);

    expect(() => middleware.authenticate(request(apiKey))).not.toThrow();
    expect(() =>
      middleware.authenticate(request(`${apiKey} `)),
    ).toThrow(PartnerUnauthorizedError);
  });

  test.each([
    ['missing', undefined],
    ['invalid', 'another-partner-key'],
    ['multiple', [apiKey, apiKey]],
  ])('rejects a %s header', (_name, header) => {
    const middleware = new PartnerApiKeyMiddleware(apiKey);

    expect(() => middleware.authenticate(request(header))).toThrow(
      PartnerUnauthorizedError,
    );
  });

  test('rejects before Fastify parses an invalid JSON body', async () => {
    const handler = vi.fn().mockResolvedValue({ status: 200 });
    const app = buildFastifyServer({
      routes: [
        {
          method: 'POST',
          path: '/api/partner/events/:eventId/purchases',
          handler: { handle: handler },
        },
      ],
      partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
      logger: { level: 'error' },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/partner/events/missing-event/purchases',
      headers: { 'content-type': 'application/json' },
      payload: '{"buyerEmail":',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthorized' });
    expect(handler).not.toHaveBeenCalled();
    await app.close();
  });

  test('allows a matching key to reach the protected handler', async () => {
    const handler = vi.fn().mockResolvedValue({
      status: 200,
      body: { authenticated: true },
    });
    const app = buildFastifyServer({
      routes: [
        {
          method: 'GET',
          path: '/api/partner/events',
          handler: { handle: handler },
        },
      ],
      partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(apiKey),
      logger: { level: 'error' },
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/partner/events',
      headers: { 'x-api-key': apiKey },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ authenticated: true });
    expect(handler).toHaveBeenCalledOnce();
    await app.close();
  });

  test('requires authentication wiring for partner-protected routes', () => {
    expect(() =>
      buildFastifyServer({
        routes: [
          {
            method: 'GET',
            path: '/api/partner/events',
            handler: { handle: vi.fn() },
          },
        ],
        logger: { level: 'error' },
      }),
    ).toThrow('Partner API key authentication is not configured');
  });
});
