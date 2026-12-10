import type { Handler, HttpRoute } from '../types.js';

export type CheckInHttpDeps = {
  checkInTicketHandler?: Handler;
  getOperationalPanelHandler?: Handler;
};

export function checkInRoutes(dependencies: CheckInHttpDeps): HttpRoute[] {
  const routes: HttpRoute[] = [];
  if (dependencies.checkInTicketHandler) {
    routes.push({
      method: 'POST',
      path: '/api/organizer/events/:eventId/check-ins',
      handler: dependencies.checkInTicketHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    });
  }
  if (dependencies.getOperationalPanelHandler) {
    routes.push({
      method: 'GET',
      path: '/api/organizer/events/:eventId/dashboard',
      handler: dependencies.getOperationalPanelHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    });
  }
  return routes;
}
