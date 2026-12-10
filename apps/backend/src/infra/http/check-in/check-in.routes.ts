import type { Handler, HttpRoute } from '../types.js';

export type CheckInHttpDeps = {
  checkInTicketHandler?: Handler;
};

export function checkInRoutes(dependencies: CheckInHttpDeps): HttpRoute[] {
  return dependencies.checkInTicketHandler
    ? [
        {
          method: 'POST',
          path: '/api/organizer/events/:eventId/check-ins',
          handler: dependencies.checkInTicketHandler,
          requiresAuthentication: true,
          requiresSameOrigin: true,
        },
      ]
    : [];
}
