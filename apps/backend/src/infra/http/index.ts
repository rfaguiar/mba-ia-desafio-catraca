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
import {
  eventRoutes,
  type EventHttpDeps,
} from './event/event.routes.js';
import {
  ticketRoutes,
  type TicketHttpDeps,
} from './ticket/ticket.routes.js';
import {
  partnerRoutes,
  type PartnerHttpDeps,
} from './partner/partner.routes.js';
import {
  checkInRoutes,
  type CheckInHttpDeps,
} from './check-in/check-in.routes.js';

export type HttpDependencies = HealthHttpDeps &
  FoundationHttpDeps &
  Partial<IdentityHttpDeps> &
  Partial<AuthorizationProbeHttpDeps> &
  Partial<EventHttpDeps> &
  Partial<TicketHttpDeps> &
  Partial<CheckInHttpDeps> &
  PartnerHttpDeps;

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
  const events =
    dependencies.createEventHandler &&
    dependencies.listOwnerEventsHandler &&
    dependencies.getOwnerEventHandler &&
    dependencies.updateEventHandler &&
    dependencies.publishEventHandler &&
    dependencies.listPublicEventsHandler
      ? eventRoutes({
          createEventHandler: dependencies.createEventHandler,
          listOwnerEventsHandler: dependencies.listOwnerEventsHandler,
          getOwnerEventHandler: dependencies.getOwnerEventHandler,
          updateEventHandler: dependencies.updateEventHandler,
          publishEventHandler: dependencies.publishEventHandler,
          listPublicEventsHandler: dependencies.listPublicEventsHandler,
          ...(dependencies.cancelEventHandler
            ? { cancelEventHandler: dependencies.cancelEventHandler }
            : {}),
          ...(dependencies.partnerCatalogProbeHandler &&
            dependencies.operationalSnapshotProbeHandler &&
            dependencies.checkInProbeHandler
            ? {
                partnerCatalogProbeHandler:
                  dependencies.partnerCatalogProbeHandler,
                operationalSnapshotProbeHandler:
                  dependencies.operationalSnapshotProbeHandler,
                checkInProbeHandler: dependencies.checkInProbeHandler,
              }
            : {}),
        })
      : [];
  const tickets = ticketRoutes(dependencies);
  const partner = partnerRoutes(dependencies);
  const checkIns = checkInRoutes(dependencies);
  return [
    ...healthRoutes(dependencies),
    ...foundationRoutes(dependencies),
    ...identity,
    ...authorizationProbe,
    ...events,
    ...tickets,
    ...checkIns,
    ...partner,
  ];
}
