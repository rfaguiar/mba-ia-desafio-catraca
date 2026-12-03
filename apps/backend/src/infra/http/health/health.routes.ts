import type { HttpRoute } from '../types.js';
import type { GetHealthHandler } from './get-health.handler.js';

export type HealthHttpDeps = {
  getHealthHandler: GetHealthHandler;
};

export function healthRoutes(dependencies: HealthHttpDeps): HttpRoute[] {
  return [
    {
      method: 'GET',
      path: '/health',
      handler: dependencies.getHealthHandler,
    },
  ];
}
