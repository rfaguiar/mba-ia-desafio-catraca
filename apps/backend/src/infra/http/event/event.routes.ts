import type { Handler, HttpRoute } from '../types.js';

export type EventHttpDeps = {
  createEventHandler: Handler;
  listOwnerEventsHandler: Handler;
};

export function eventRoutes(dependencies: EventHttpDeps): HttpRoute[] {
  return [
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
  ];
}
