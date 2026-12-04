import { readFile } from 'node:fs/promises';
import { describe, expect, test, vi } from 'vitest';
import { EventOwnershipAuthorizer } from '../../apps/backend/src/domain/authorization/event-ownership.gateway.js';
import { F02AuthorizationProbeHandler } from '../../apps/backend/src/infra/http/authorization/f02-authorization-probe.handler.js';
import { authorizationProbeRoutes } from '../../apps/backend/src/infra/http/authorization/authorization-probe.routes.js';
import { buildFastifyServer } from '../../apps/backend/src/infra/http/fastify-server.js';
import { SessionAuthenticationMiddleware } from '../../apps/backend/src/infra/http/middleware/auth.js';
import { AuthorizeEventOwnerUseCase } from '../../apps/backend/src/usecase/authorization/authorize-event-owner.usecase.js';
import { ReadF02AuthorizationResourcesUseCase } from '../../apps/backend/src/usecase/authorization/read-f02-authorization-resources.usecase.js';

const organizerA = {
  id: 'organizer-a-id',
  name: 'Organizador A',
  email: 'organizer-a@catraca.local',
  role: 'organizer' as const,
};
const participant = {
  id: 'participant-id',
  name: 'Participante',
  email: 'participant@catraca.local',
  role: 'participant' as const,
};

describe('F02 authorization API probe', () => {
  test('lists only resources owned by the authenticated organizer', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/f02/authorization/events',
      headers: { cookie: 'catraca_session=organizer-a' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: 'f02-resource-a',
        name: 'Recurso de preparação A',
      },
    ]);
    expect(response.body).not.toContain('Recurso de preparação B');
    await app.close();
  });

  test('returns indistinguishable not-found responses for foreign and missing resources', async () => {
    const app = await buildApp();

    const foreign = await app.inject({
      method: 'GET',
      url: '/api/f02/authorization/events/f02-resource-b',
      headers: { cookie: 'catraca_session=organizer-a' },
    });
    const missing = await app.inject({
      method: 'GET',
      url: '/api/f02/authorization/events/id-inexistente',
      headers: { cookie: 'catraca_session=organizer-a' },
    });

    expect(foreign.statusCode).toBe(404);
    expect(missing.statusCode).toBe(404);
    expect(foreign.json()).toEqual({ error: 'not_found' });
    expect(missing.body).toBe(foreign.body);
    expect(foreign.body).not.toMatch(/preparação B|organizer-b|B/u);
    await app.close();
  });

  test('rejects participant role supplied by the client', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/f02/authorization/events?role=organizer',
      headers: { cookie: 'catraca_session=participant' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'forbidden' });
    expect(response.body).not.toContain('f02-resource');
    await app.close();
  });

  test('requires a valid session before authorization', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/f02/authorization/events',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthenticated' });
    await app.close();
  });
});

async function buildApp(): Promise<
  ReturnType<typeof buildFastifyServer>
> {
  const fixture = JSON.parse(
    await readFile(
      new URL('../fixtures/f02/authorization-resources.json', import.meta.url),
      'utf8',
    ),
  ) as Array<{ id: string; name: string; ownerEmail: string }>;
  const fixtureResources = fixture.map((resource) => ({
    id: resource.id,
    name: resource.name,
    ownerId:
      resource.ownerEmail === organizerA.email
        ? organizerA.id
        : 'organizer-b-id',
  }));
  const authorizeEventOwner = new AuthorizeEventOwnerUseCase(
    new EventOwnershipAuthorizer(),
  );
  const handler = new F02AuthorizationProbeHandler(
    new ReadF02AuthorizationResourcesUseCase(
      authorizeEventOwner,
      fixtureResources,
    ),
  );
  const resolveSession = {
    execute: vi.fn(async ({ token }: { token: string }) => {
      if (token === 'organizer-a') return organizerA;
      if (token === 'participant') return participant;
      return null;
    }),
  };
  return buildFastifyServer({
    routes: authorizationProbeRoutes({ authorizationProbeHandler: handler }),
    sessionAuthentication: new SessionAuthenticationMiddleware(
      resolveSession,
      'catraca_session',
    ),
    logger: { level: 'error' },
  });
}
