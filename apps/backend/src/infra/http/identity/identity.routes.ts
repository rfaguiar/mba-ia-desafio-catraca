import type { Handler } from '../types.js';
import type { HttpRoute } from '../types.js';

export type IdentityHttpDeps = {
  registerParticipantHandler: Handler;
  authenticateHandler: Handler;
  getSessionHandler: Handler;
  revokeSessionHandler: Handler;
};

export function identityRoutes(dependencies: IdentityHttpDeps): HttpRoute[] {
  return [
    {
      method: 'POST',
      path: '/api/auth/register',
      handler: dependencies.registerParticipantHandler,
      requiresSameOrigin: true,
    },
    {
      method: 'POST',
      path: '/api/auth/login',
      handler: dependencies.authenticateHandler,
      requiresSameOrigin: true,
    },
    {
      method: 'GET',
      path: '/api/auth/session',
      handler: dependencies.getSessionHandler,
      requiresAuthentication: true,
    },
    {
      method: 'POST',
      path: '/api/auth/logout',
      handler: dependencies.revokeSessionHandler,
      requiresSameOrigin: true,
    },
  ];
}
