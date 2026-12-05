import type { Handler, HttpRoute } from '../types.js';

export type AuthorizationProbeHttpDeps = {
  authorizationProbeHandler: Handler;
};

export function authorizationProbeRoutes(
  dependencies: AuthorizationProbeHttpDeps,
): HttpRoute[] {
  return [
    {
      method: 'GET',
      path: '/api/f02/authorization/events',
      handler: dependencies.authorizationProbeHandler,
      requiresAuthentication: true,
    },
    {
      method: 'GET',
      path: '/api/f02/authorization/events/:eventId',
      handler: dependencies.authorizationProbeHandler,
      requiresAuthentication: true,
    },
  ];
}
