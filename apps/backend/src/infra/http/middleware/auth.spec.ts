import { describe, expect, test, vi } from 'vitest';
import { UnauthenticatedError } from '../../../domain/_shared/errors.js';
import { buildFastifyServer } from '../fastify-server.js';
import type { HttpRequest } from '../types.js';
import { SessionAuthenticationMiddleware } from './auth.js';

const request: HttpRequest = {
  method: 'GET',
  path: '/protected',
  params: {},
  query: {},
  body: {
    principal: {
      id: 'attacker',
      role: 'organizer',
    },
  },
  headers: {
    cookie: 'catraca_session=trusted-token',
    'x-user-id': 'attacker',
  },
};

describe('SessionAuthenticationMiddleware', () => {
  test('fails startup when a protected route lacks the middleware', () => {
    expect(() =>
      buildFastifyServer({
        routes: [
          {
            method: 'GET',
            path: '/protected',
            requiresAuthentication: true,
            handler: { handle: vi.fn() },
          },
        ],
        logger: { level: 'error' },
      }),
    ).toThrow('Session authentication is not configured for protected routes');
  });

  test('populates the trusted principal exclusively from the session', async () => {
    const principal = {
      id: 'trusted-user',
      name: 'Pessoa Confiável',
      email: 'trusted@example.com',
      role: 'participant' as const,
    };
    const resolveSession = {
      execute: vi.fn().mockResolvedValue(principal),
    };
    const middleware = new SessionAuthenticationMiddleware(
      resolveSession,
      'catraca_session',
    );

    await expect(middleware.authenticate(request)).resolves.toEqual(principal);
    expect(resolveSession.execute).toHaveBeenCalledWith({
      token: 'trusted-token',
    });
  });

  test.each([
    ['missing cookie', undefined],
    ['unknown cookie', 'catraca_session=unknown-token'],
  ])('rejects protected requests with a %s', async (_name, cookie) => {
    const resolveSession = {
      execute: vi.fn().mockResolvedValue(null),
    };
    const middleware = new SessionAuthenticationMiddleware(
      resolveSession,
      'catraca_session',
    );
    const protectedRequest = {
      ...request,
      headers: cookie ? { cookie } : {},
    };

    await expect(
      middleware.authenticate(protectedRequest),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    expect(protectedRequest).not.toHaveProperty('principal');
  });
});
