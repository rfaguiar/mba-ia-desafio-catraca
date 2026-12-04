import { describe, expect, test, vi } from 'vitest';
import { buildFastifyServer } from '../fastify-server.js';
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
      headers: { 'content-type': 'application/json' },
      payload: {
        name: user.name,
        email: user.email,
        password: 'SenhaSegura123',
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ user });
    expect(response.headers['set-cookie']).toContain(
      'catraca_session=opaque-register-token',
    );
    expect(response.body).not.toContain('opaque-register-token');
    await app.close();
  });

  test('rejects registration fields that could elevate the role', async () => {
    const registerParticipant = { execute: vi.fn() };
    const app = buildApp({ registerParticipant });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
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

  test('resolves and revokes the session from its cookie', async () => {
    const resolveSession = { execute: vi.fn().mockResolvedValue(user) };
    const revokeSession = { execute: vi.fn().mockResolvedValue(undefined) };
    const app = buildApp({ resolveSession, revokeSession });

    const session = await app.inject({
      method: 'GET',
      url: '/api/auth/session',
      headers: { cookie: 'catraca_session=current-token' },
    });
    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie: 'catraca_session=current-token' },
    });

    expect(session.statusCode).toBe(200);
    expect(session.json()).toEqual({ user });
    expect(resolveSession.execute).toHaveBeenCalledWith({
      token: 'current-token',
    });
    expect(logout.statusCode).toBe(204);
    expect(logout.headers['set-cookie']).toContain('Max-Age=0');
    expect(revokeSession.execute).toHaveBeenCalledWith({
      token: 'current-token',
    });
    await app.close();
  });

  test.each([
    ['missing cookie', undefined, vi.fn()],
    ['invalid cookie', 'catraca_session=invalid-token', vi.fn().mockResolvedValue(null)],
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
    ConstructorParameters<typeof GetSessionHandler>[0],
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
      ),
      authenticateHandler: new AuthenticateHandler(authenticate),
      getSessionHandler: new GetSessionHandler(resolveSession),
      revokeSessionHandler: new RevokeSessionHandler(revokeSession),
    }),
    logger: { level: 'error' },
  });
}
