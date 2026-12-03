import {
  foundationRoutes,
  type FoundationHttpDeps,
} from './foundation/foundation.routes.js';
import { healthRoutes, type HealthHttpDeps } from './health/health.routes.js';
import type { HttpRoute } from './types.js';

export type HttpDependencies = HealthHttpDeps & FoundationHttpDeps;

export function buildHttpRoutes(dependencies: HttpDependencies): HttpRoute[] {
  return [...healthRoutes(dependencies), ...foundationRoutes(dependencies)];
}
