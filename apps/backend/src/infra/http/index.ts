import { healthRoutes, type HealthHttpDeps } from './health/health.routes.js';
import type { HttpRoute } from './types.js';

export type HttpDependencies = HealthHttpDeps;

export function buildHttpRoutes(dependencies: HttpDependencies): HttpRoute[] {
  return [...healthRoutes(dependencies)];
}
