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
import {
  authorizationProbeRoutes,
  type AuthorizationProbeHttpDeps,
} from './authorization/authorization-probe.routes.js';

export type HttpDependencies = HealthHttpDeps &
  FoundationHttpDeps &
  Partial<IdentityHttpDeps> &
  Partial<AuthorizationProbeHttpDeps>;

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
  const authorizationProbe = dependencies.authorizationProbeHandler
    ? authorizationProbeRoutes({
        authorizationProbeHandler: dependencies.authorizationProbeHandler,
      })
    : [];
  return [
    ...healthRoutes(dependencies),
    ...foundationRoutes(dependencies),
    ...identity,
    ...authorizationProbe,
  ];
}
