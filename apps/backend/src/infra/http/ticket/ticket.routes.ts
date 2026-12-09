import type { Handler, HttpRoute } from '../types.js';

export type TicketHttpDeps = {
  reserveWebTicketHandler?: Handler;
  reserveTicketProbeHandler?: Handler;
  getTicketSummaryHandler?: Handler;
  getParticipantTicketSummaryHandler?: Handler;
  listParticipantTicketsHandler?: Handler;
};

export function ticketRoutes(dependencies: TicketHttpDeps): HttpRoute[] {
  const routes: HttpRoute[] = [];
  if (dependencies.reserveWebTicketHandler) {
    routes.push({
      method: 'POST',
      path: '/api/events/:eventId/purchases',
      handler: dependencies.reserveWebTicketHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    });
  }
  if (dependencies.reserveTicketProbeHandler) {
    routes.push({
      method: 'POST',
      path: '/api/f04/reservations',
      handler: dependencies.reserveTicketProbeHandler,
    });
  }
  if (dependencies.getTicketSummaryHandler) {
    routes.push({
      method: 'GET',
      path: '/api/f04/tickets/:ticketId',
      handler: dependencies.getTicketSummaryHandler,
    });
  }
  if (dependencies.getParticipantTicketSummaryHandler) {
    routes.push({
      method: 'GET',
      path: '/api/tickets/:ticketId',
      handler: dependencies.getParticipantTicketSummaryHandler,
      requiresAuthentication: true,
    });
  }
  if (dependencies.listParticipantTicketsHandler) {
    routes.push({
      method: 'GET',
      path: '/api/me/tickets',
      handler: dependencies.listParticipantTicketsHandler,
      requiresAuthentication: true,
    });
  }
  return routes;
}
