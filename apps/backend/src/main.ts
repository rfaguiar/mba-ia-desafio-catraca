import type { FastifyInstance } from 'fastify';
import { config } from './config/env.js';
import type { DatabaseHealthGateway } from './domain/health/database-health.gateway.js';
import { GetHealthHandler } from './infra/http/health/get-health.handler.js';
import { buildHttpRoutes } from './infra/http/index.js';
import { buildFastifyServer } from './infra/http/fastify-server.js';
import { GetHealthUseCase } from './usecase/health/get-health.usecase.js';

export type BootstrapDependencies = {
  databaseHealth: DatabaseHealthGateway;
};

export function bootstrap(
  dependencies: BootstrapDependencies,
): FastifyInstance {
  const getHealth = new GetHealthUseCase(dependencies.databaseHealth);
  const getHealthHandler = new GetHealthHandler(getHealth);
  const routes = buildHttpRoutes({ getHealthHandler });

  return buildFastifyServer({
    routes,
    logger: { level: config.logLevel },
  });
}
