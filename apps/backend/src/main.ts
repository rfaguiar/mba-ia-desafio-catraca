import type { FastifyInstance } from 'fastify';
import { PrismaPg } from '@prisma/adapter-pg';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '../generated/client/client.js';
import { config } from './config/env.js';
import type { DatabaseHealthGateway } from './domain/health/database-health.gateway.js';
import { PrismaDatabaseHealthGateway } from './infra/gateway/prisma-database-health.gateway.js';
import { SimulatedPaymentGateway } from './infra/gateway/simulated-payment.gateway.js';
import { GetFoundationPreparationHandler } from './infra/http/foundation/get-foundation-preparation.handler.js';
import { GetHealthHandler } from './infra/http/health/get-health.handler.js';
import { buildHttpRoutes } from './infra/http/index.js';
import { buildFastifyServer } from './infra/http/fastify-server.js';
import { JobPrismaRepository } from './infra/repository/foundation/job.prisma-repository.js';
import { PaymentJobWorker } from './infra/worker/payment-job.worker.js';
import { ProcessPaymentJobUseCase } from './usecase/foundation/process-payment-job.usecase.js';
import { GetFoundationPreparationUseCase } from './usecase/foundation/get-foundation-preparation.usecase.js';
import { GetHealthUseCase } from './usecase/health/get-health.usecase.js';

export type BootstrapDependencies = {
  databaseHealth?: DatabaseHealthGateway;
};

export function bootstrap(
  dependencies: BootstrapDependencies = {},
): FastifyInstance {
  const runtime = createRuntime(dependencies);
  const getHealth = new GetHealthUseCase(
    runtime.databaseHealth,
    runtime.worker.isRunning.bind(runtime.worker),
  );
  const getHealthHandler = new GetHealthHandler(getHealth);
  const preparationDependencies =
    config.nodeEnv === 'production'
      ? {}
      : {
          getFoundationPreparationHandler:
            new GetFoundationPreparationHandler(
              new GetFoundationPreparationUseCase(),
            ),
        };
  const routes = buildHttpRoutes({
    getHealthHandler,
    ...preparationDependencies,
  });
  const app = buildFastifyServer({
    routes,
    logger: { level: config.logLevel },
  });

  app.addHook('onReady', async () => runtime.worker.start());
  app.addHook('onClose', async () => runtime.close());

  return app;
}

function createRuntime(dependencies: BootstrapDependencies): {
  databaseHealth: DatabaseHealthGateway;
  worker: Pick<PaymentJobWorker, 'isRunning' | 'start' | 'stop'>;
  close: () => Promise<void>;
} {
  if (dependencies.databaseHealth) {
    return {
      databaseHealth: dependencies.databaseHealth,
      worker: {
        start: () => undefined,
        stop: async () => undefined,
        isRunning: () => true,
      },
      close: async () => undefined,
    };
  }

  const adapter = new PrismaPg({ connectionString: config.databaseUrl });
  const prisma = new PrismaClient({ adapter });
  const jobRepository = new JobPrismaRepository(prisma);
  const paymentGateway = new SimulatedPaymentGateway({
    ...(config.gatewayShortDelayMs === undefined
      ? {}
      : { shortDelayMs: config.gatewayShortDelayMs }),
    ...(config.gatewayLongDelayMs === undefined
      ? {}
      : { longDelayMs: config.gatewayLongDelayMs }),
  });
  const processPaymentJob = new ProcessPaymentJobUseCase(paymentGateway);
  const worker = new PaymentJobWorker(jobRepository, processPaymentJob);

  return {
    databaseHealth: new PrismaDatabaseHealthGateway(prisma),
    worker,
    close: async () => {
      await worker.stop();
      await prisma.$disconnect();
    },
  };
}

async function start(): Promise<void> {
  const app = bootstrap();
  const shutdown = async (): Promise<void> => app.close();

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  await app.listen({
    host: '0.0.0.0',
    port: config.port,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await start();
}
