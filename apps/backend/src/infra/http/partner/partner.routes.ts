import type { Handler, HttpRoute } from '../types.js';

export type PartnerHttpDeps = {
  listEventsHandler?: Handler;
};

export function partnerRoutes(
  dependencies: PartnerHttpDeps,
): HttpRoute[] {
  const routes: HttpRoute[] = [];
  if (dependencies.listEventsHandler) {
    routes.push({
      method: 'GET',
      path: '/api/partner/events',
      handler: dependencies.listEventsHandler,
    });
  }
  return routes;
}
