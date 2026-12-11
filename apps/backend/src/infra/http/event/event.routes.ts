import type { Handler, HttpRoute } from '../types.js';

export type EventHttpDeps = {
  createEventHandler: Handler;
  listOwnerEventsHandler: Handler;
  getOwnerEventHandler: Handler;
  updateEventHandler: Handler;
  publishEventHandler: Handler;
  listPublicEventsHandler: Handler;
  cancelEventHandler?: Handler;
  partnerCatalogProbeHandler?: Handler;
  operationalSnapshotProbeHandler?: Handler;
  checkInProbeHandler?: Handler;
};

export function eventRoutes(dependencies: EventHttpDeps): HttpRoute[] {
  const routes: HttpRoute[] = [
    {
      method: 'GET',
      path: '/api/events',
      handler: dependencies.listPublicEventsHandler,
    },
    {
      method: 'POST',
      path: '/api/organizer/events',
      handler: dependencies.createEventHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    },
    {
      method: 'GET',
      path: '/api/organizer/events',
      handler: dependencies.listOwnerEventsHandler,
      requiresAuthentication: true,
    },
    {
      method: 'GET',
      path: '/api/organizer/events/:eventId',
      handler: dependencies.getOwnerEventHandler,
      requiresAuthentication: true,
    },
    {
      method: 'PATCH',
      path: '/api/organizer/events/:eventId',
      handler: dependencies.updateEventHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    },
    {
      method: 'POST',
      path: '/api/organizer/events/:eventId/publish',
      handler: dependencies.publishEventHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    },
  ];
  if (dependencies.cancelEventHandler) {
    routes.push({
      method: 'POST',
      path: '/api/organizer/events/:eventId/cancel',
      handler: dependencies.cancelEventHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    });
  }
  if (
    dependencies.partnerCatalogProbeHandler &&
    dependencies.operationalSnapshotProbeHandler &&
    dependencies.checkInProbeHandler
  ) {
    routes.push(
      {
        method: 'GET',
        path: '/api/f08/partner-catalog-probe',
        handler: dependencies.partnerCatalogProbeHandler,
        requiresAuthentication: true,
      },
      {
        method: 'GET',
        path: '/api/f08/events/:eventId/operational-snapshot',
        handler: dependencies.operationalSnapshotProbeHandler,
        requiresAuthentication: true,
      },
      {
        method: 'POST',
        path: '/api/f08/events/:eventId/check-in-probe',
        handler: dependencies.checkInProbeHandler,
        requiresAuthentication: true,
        requiresSameOrigin: true,
      },
    );
  }
  return routes;
}
