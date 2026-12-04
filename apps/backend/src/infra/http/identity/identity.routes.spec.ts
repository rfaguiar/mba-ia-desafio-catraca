import { describe, expect, test, vi } from 'vitest';
import { InvalidCredentialsError } from '../../../domain/identity/errors.js';
import type { ResolveSessionUseCase } from '../../../usecase/session/resolve-session.usecase.js';
import { buildFastifyServer } from '../fastify-server.js';
import { SessionAuthenticationMiddleware } from '../middleware/auth.js';
import { SameOriginMiddleware } from '../middleware/same-origin.js';
import { identityRoutes } from './identity.routes.js';
import { AuthenticateHandler } from './authenticate.handler.js';
import { GetSessionHandler } from './get-session.handler.js';
import { RegisterParticipantHandler } from './register-participant.handler.js';
import { RevokeSessionHandler } from './revoke-session.handler.js';

const user = {
  id: '8d1ef2ae-5f4e-4d94-a3b0-bfdf4f7f2e55',
  name: 'Nova Pessoa',
  email: 'nova-pessoa@example.com',
  role: 'participant' as const,
};
const sessionCookie = {
  name: 'catraca_session',
  maxAgeSeconds: 604_800,
  secure: false,
};

describe('identity HTTP routes', () => {
  test('registers a participant without exposing the opaque token', async () => {
    const registerParticipant = {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'opaque-register-token',
      }),
    };
    const app = buildApp({ registerParticipant });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:3000',
      },
      payload: {
        name: user.name,
        email: user.email,
        password: 'SenhaSegura123',
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ user });
    expect(response.headers['set-cookie']).toBe(
      'catraca_session=opaque-register-token; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax',
    );
    expect(response.body).not.toContain('opaque-register-token');
    await app.close();
  });

  test('normalizes email whitespace before validating registration', async () => {
    const registerParticipant = {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'opaque-register-token',
      }),
    };
    const app = buildApp({ registerParticipant });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: user.name,
        email: `  ${user.email}  `,
        password: 'SenhaSegura123',
      },
    });

    expect(response.statusCode).toBe(201);
    expect(registerParticipant.execute).toHaveBeenCalledWith({
      name: user.name,
      email: user.email,
      password: 'SenhaSegura123',
    });
    await app.close();
  });

  test('validates registration name and password by Unicode code point', async () => {
    const registerParticipant = {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'opaque-register-token',
      }),
    };
    const app = buildApp({ registerParticipant });

    const valid = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: '😀A',
        email: user.email,
        password: '😀😀😀😀😀😀😀A',
      },
    });
    const shortName = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: '😀',
        email: user.email,
        password: 'SenhaSegura123',
      },
    });
    const shortPassword = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: user.name,
        email: user.email,
        password: '😀😀😀😀😀😀A',
      },
    });

    expect(valid.statusCode).toBe(201);
    expect(shortName.statusCode).toBe(422);
    expect(shortName.json()).toMatchObject({
      error: 'invalid_request',
      fields: { name: expect.any(String) },
    });
    expect(shortPassword.statusCode).toBe(422);
    expect(shortPassword.json()).toMatchObject({
      error: 'invalid_request',
      fields: { password: expect.any(String) },
    });
    await app.close();
  });

  test('rejects registration fields that could elevate the role', async () => {
    const registerParticipant = { execute: vi.fn() };
    const app = buildApp({ registerParticipant });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: user.name,
        email: user.email,
        password: 'SenhaSegura123',
        role: 'organizer',
      },
    });

    expect(response.statusCode).toBe(422);
    expect(registerParticipant.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('rejects malformed registration before creating an account', async () => {
    const registerParticipant = { execute: vi.fn() };
    const app = buildApp({ registerParticipant });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        name: user.name,
        email: 'not-an-email',
        password: 'SenhaSegura123',
      },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: 'invalid_request',
      fields: { email: expect.any(String) },
    });
    expect(registerParticipant.execute).not.toHaveBeenCalled();
    await app.close();
  });

  test('resolves and revokes the session from its cookie', async () => {
    let revoked = false;
    const resolveSession = {
      execute: vi.fn(async () => (revoked ? null : user)),
    };
    const revokeSession = {
      execute: vi.fn(async () => {
        revoked = true;
      }),
    };
    const app = buildApp({ resolveSession, revokeSession });

    const session = await app.inject({
      method: 'GET',
      url: '/api/auth/session',
      headers: {
        cookie: 'catraca_session=current-token',
        origin: 'http://127.0.0.1:3000',
      },
    });
    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        cookie: 'catraca_session=current-token',
        origin: 'http://127.0.0.1:3000',
      },
    });
    const repeatedLogout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        cookie: 'catraca_session=current-token',
        origin: 'http://127.0.0.1:3000',
      },
    });
    const sessionAfterLogout = await app.inject({
      method: 'GET',
      url: '/api/auth/session',
      headers: { cookie: 'catraca_session=current-token' },
    });

    expect(session.statusCode).toBe(200);
    expect(session.json()).toEqual({ user });
    expect(session.headers['cache-control']).toBe('no-store');
    expect(resolveSession.execute).toHaveBeenCalledWith({
      token: 'current-token',
    });
    expect(logout.statusCode).toBe(204);
    expect(logout.headers['set-cookie']).toContain('Max-Age=0');
    expect(repeatedLogout.statusCode).toBe(204);
    expect(sessionAfterLogout.statusCode).toBe(401);
    expect(revokeSession.execute).toHaveBeenCalledTimes(2);
    expect(revokeSession.execute).toHaveBeenNthCalledWith(1, {
      token: 'current-token',
    });
    await app.close();
  });

  test.each([
    ['missing cookie', undefined, vi.fn()],
    [
      'unknown token',
      'catraca_session=unknown-token',
      vi.fn().mockResolvedValue(null),
    ],
    [
      'expired session',
      'catraca_session=expired-token',
      vi.fn().mockResolvedValue(null),
    ],
    [
      'revoked session',
      'catraca_session=revoked-token',
      vi.fn().mockResolvedValue(null),
    ],
  ])('rejects a session with a %s', async (_name, cookie, resolveSession) => {
    const app = buildApp({
      resolveSession: { execute: resolveSession },
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/session',
      ...(cookie ? { headers: { cookie } } : {}),
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthenticated' });
    expect(response.json()).not.toHaveProperty('user');
    await app.close();
  });

  test('returns only the public profile on login', async () => {
    const authenticate = {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'opaque-login-token',
      }),
    };
    const app = buildApp({ authenticate });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: { email: user.email, password: 'SenhaSegura123' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ user });
    expect(authenticate.execute).toHaveBeenCalledWith({
      email: user.email,
      password: 'SenhaSegura123',
    });
    expect(response.body).not.toContain('opaque-login-token');
    await app.close();
  });

  test('normalizes email and counts password code points on login', async () => {
    const authenticate = {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'opaque-login-token',
      }),
    };
    const app = buildApp({ authenticate });

    const valid = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        email: `  ${user.email}  `,
        password: '😀😀😀😀😀😀😀A',
      },
    });
    const shortPassword = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: {
        email: user.email,
        password: '😀😀😀😀😀😀A',
      },
    });

    expect(valid.statusCode).toBe(200);
    expect(authenticate.execute).toHaveBeenCalledWith({
      email: user.email,
      password: '😀😀😀😀😀😀😀A',
    });
    expect(shortPassword.statusCode).toBe(422);
    expect(shortPassword.json()).toMatchObject({
      error: 'invalid_request',
      fields: { password: expect.any(String) },
    });
    await app.close();
  });

  test('returns identical generic failures for invalid credentials', async () => {
    const authenticate = {
      execute: vi.fn().mockRejectedValue(new InvalidCredentialsError()),
    };
    const app = buildApp({ authenticate });

    const wrongPassword = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: { email: user.email, password: 'SenhaErrada123' },
    });
    const unknownEmail = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'http://127.0.0.1:3000' },
      payload: { email: 'ausente@example.com', password: 'SenhaErrada123' },
    });

    expect(wrongPassword.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual({ error: 'invalid_credentials' });
    expect(wrongPassword.body).toBe(unknownEmail.body);
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();
    expect(unknownEmail.headers['set-cookie']).toBeUndefined();
    await app.close();
  });

  test('rejects a foreign login before authenticating', async () => {
    const authenticate = {
      execute: vi.fn(),
    };
    const app = buildApp({ authenticate });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'https://attacker.example' },
      payload: { email: user.email, password: 'SenhaSegura123' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'invalid_origin' });
    expect(authenticate.execute).not.toHaveBeenCalled();
    expect(response.headers['set-cookie']).toBeUndefined();
    await app.close();
  });

  test.each([
    [
      'registration',
      '/api/auth/register',
      {
        name: user.name,
        email: user.email,
        password: 'SenhaSegura123',
      },
      'registerParticipant',
    ],
    [
      'logout',
      '/api/auth/logout',
      undefined,
      'revokeSession',
    ],
  ] as const)(
    'rejects a foreign %s before mutating state',
    async (_name, url, payload, dependency) => {
      const registerParticipant = { execute: vi.fn() };
      const revokeSession = { execute: vi.fn() };
      const app = buildApp({ registerParticipant, revokeSession });

      const response = await app.inject({
        method: 'POST',
        url,
        headers: {
          cookie: 'catraca_session=current-token',
          origin: 'https://attacker.example',
        },
        ...(payload ? { payload } : {}),
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: 'invalid_origin' });
      expect(
        dependency === 'registerParticipant'
          ? registerParticipant.execute
          : revokeSession.execute,
      ).not.toHaveBeenCalled();
      expect(response.headers['set-cookie']).toBeUndefined();
      await app.close();
    },
  );
});

type HandlerOverrides = {
  registerParticipant?: Pick<
    ConstructorParameters<typeof RegisterParticipantHandler>[0],
    'execute'
  >;
  authenticate?: Pick<
    ConstructorParameters<typeof AuthenticateHandler>[0],
    'execute'
  >;
  resolveSession?: Pick<
    ResolveSessionUseCase,
    'execute'
  >;
  revokeSession?: Pick<
    ConstructorParameters<typeof RevokeSessionHandler>[0],
    'execute'
  >;
};

function buildApp(overrides: HandlerOverrides = {}) {
  const registerParticipant =
    overrides.registerParticipant ?? {
      execute: vi.fn().mockResolvedValue({
        user,
        sessionToken: 'register-token',
      }),
    };
  const authenticate =
    overrides.authenticate ?? {
      execute: vi
        .fn()
        .mockResolvedValue({ user, sessionToken: 'login-token' }),
    };
  const resolveSession =
    overrides.resolveSession ?? {
      execute: vi.fn().mockResolvedValue(user),
    };
  const revokeSession =
    overrides.revokeSession ?? {
      execute: vi.fn().mockResolvedValue(undefined),
    };

  return buildFastifyServer({
    routes: identityRoutes({
      registerParticipantHandler: new RegisterParticipantHandler(
        registerParticipant,
        sessionCookie,
      ),
      authenticateHandler: new AuthenticateHandler(
        authenticate,
        sessionCookie,
      ),
      getSessionHandler: new GetSessionHandler(),
      revokeSessionHandler: new RevokeSessionHandler(
        revokeSession,
        sessionCookie,
      ),
    }),
    sessionAuthentication: new SessionAuthenticationMiddleware(
      resolveSession,
      sessionCookie.name,
    ),
    sameOrigin: new SameOriginMiddleware('http://127.0.0.1:3000'),
    logger: { level: 'error' },
  });
}
