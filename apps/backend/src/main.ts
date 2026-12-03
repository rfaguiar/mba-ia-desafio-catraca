import type { FastifyInstance } from 'fastify';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/client/client.js';
import { config } from './config/env.js';
import type { DatabaseHealthGateway } from './domain/health/database-health.gateway.js';
import { PrismaDatabaseHealthGateway } from './infra/gateway/prisma-database-health.gateway.js';
import { GetHealthHandler } from './infra/http/health/get-health.handler.js';
import { buildHttpRoutes } from './infra/http/index.js';
import { buildFastifyServer } from './infra/http/fastify-server.js';
import { GetHealthUseCase } from './usecase/health/get-health.usecase.js';

export type BootstrapDependencies = {
  databaseHealth?: DatabaseHealthGateway;
};

export function bootstrap(
  dependencies: BootstrapDependencies = {},
): FastifyInstance {
  const runtime = createRuntime(dependencies);
  const getHealth = new GetHealthUseCase(runtime.databaseHealth);
  const getHealthHandler = new GetHealthHandler(getHealth);
  const routes = buildHttpRoutes({ getHealthHandler });
  const app = buildFastifyServer({
    routes,
    logger: { level: config.logLevel },
  });

  if (runtime.close) {
    app.addHook('onClose', runtime.close);
  }

  return app;
}

function createRuntime(dependencies: BootstrapDependencies): {
  databaseHealth: DatabaseHealthGateway;
  close?: () => Promise<void>;
} {
  if (dependencies.databaseHealth) {
    return { databaseHealth: dependencies.databaseHealth };
  }

  const adapter = new PrismaPg({ connectionString: config.databaseUrl });
  const prisma = new PrismaClient({ adapter });

  return {
    databaseHealth: new PrismaDatabaseHealthGateway(prisma),
    close: async () => prisma.$disconnect(),
  };
}
