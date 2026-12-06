import type { Handler, HttpRoute } from '../types.js';

export type EventHttpDeps = {
  createEventHandler: Handler;
  listOwnerEventsHandler: Handler;
  getOwnerEventHandler: Handler;
  updateEventHandler: Handler;
  publishEventHandler: Handler;
  listPublicEventsHandler: Handler;
};

export function eventRoutes(dependencies: EventHttpDeps): HttpRoute[] {
  return [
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
}
