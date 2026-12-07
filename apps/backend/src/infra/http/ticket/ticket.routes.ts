import type { Handler, HttpRoute } from '../types.js';

export type TicketHttpDeps = {
  reserveWebTicketHandler: Handler;
};

export function ticketRoutes(dependencies: TicketHttpDeps): HttpRoute[] {
  return [
    {
      method: 'POST',
      path: '/api/events/:eventId/purchases',
      handler: dependencies.reserveWebTicketHandler,
      requiresAuthentication: true,
      requiresSameOrigin: true,
    },
  ];
}
