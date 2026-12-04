import {
  foundationRoutes,
  type FoundationHttpDeps,
} from './foundation/foundation.routes.js';
import { healthRoutes, type HealthHttpDeps } from './health/health.routes.js';
import {
  identityRoutes,
  type IdentityHttpDeps,
} from './identity/identity.routes.js';
import type { HttpRoute } from './types.js';

export type HttpDependencies = HealthHttpDeps &
  FoundationHttpDeps &
  Partial<IdentityHttpDeps>;

export function buildHttpRoutes(dependencies: HttpDependencies): HttpRoute[] {
  const identity =
    dependencies.registerParticipantHandler &&
    dependencies.authenticateHandler &&
    dependencies.getSessionHandler &&
    dependencies.revokeSessionHandler
      ? identityRoutes({
          registerParticipantHandler: dependencies.registerParticipantHandler,
          authenticateHandler: dependencies.authenticateHandler,
          getSessionHandler: dependencies.getSessionHandler,
          revokeSessionHandler: dependencies.revokeSessionHandler,
        })
      : [];
  return [
    ...healthRoutes(dependencies),
    ...foundationRoutes(dependencies),
    ...identity,
  ];
}
