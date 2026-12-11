import type { FastifyInstance } from 'fastify';
import { PrismaPg } from '@prisma/adapter-pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { PrismaClient } from '../generated/client/client.js';
import { config } from './config/env.js';
import type { DatabaseHealthGateway } from './domain/health/database-health.gateway.js';
import type { UserRepository } from './domain/identity/user.repository.js';
import { PrismaDatabaseHealthGateway } from './infra/gateway/prisma-database-health.gateway.js';
import { SimulatedPaymentGateway } from './infra/gateway/simulated-payment.gateway.js';
import { GetFoundationPreparationHandler } from './infra/http/foundation/get-foundation-preparation.handler.js';
import { GetHealthHandler } from './infra/http/health/get-health.handler.js';
import { AuthenticateHandler } from './infra/http/identity/authenticate.handler.js';
import { GetSessionHandler } from './infra/http/identity/get-session.handler.js';
import { RegisterParticipantHandler } from './infra/http/identity/register-participant.handler.js';
import { RevokeSessionHandler } from './infra/http/identity/revoke-session.handler.js';
import { CreateEventHandler } from './infra/http/event/create-event.handler.js';
import { ListOwnerEventsHandler } from './infra/http/event/list-owner-events.handler.js';
import { GetOwnerEventHandler } from './infra/http/event/get-owner-event.handler.js';
import { UpdateEventHandler } from './infra/http/event/update-event.handler.js';
import { PublishEventHandler } from './infra/http/event/publish-event.handler.js';
import { ListPublicEventsHandler } from './infra/http/event/list-public-events.handler.js';
import { CancelEventHandler } from './infra/http/event/cancel-event.handler.js';
import {
  CheckInProbeHandler,
  GetOperationalSnapshotProbeHandler,
  ListPartnerCatalogProbeHandler,
} from './infra/http/event/event-cancellation-probe.handler.js';
import { ListEventsHandler } from './infra/http/partner/list-events.handler.js';
import { CreatePurchaseHandler } from './infra/http/partner/create-purchase.handler.js';
import { GetTicketHandler } from './infra/http/partner/get-ticket.handler.js';
import { ReserveWebTicketHandler } from './infra/http/ticket/reserve-web-ticket.handler.js';
import { ReserveTicketProbeHandler } from './infra/http/ticket/reserve-ticket-probe.handler.js';
import { GetTicketSummaryHandler } from './infra/http/ticket/get-ticket-summary.handler.js';
import { GetParticipantTicketSummaryHandler } from './infra/http/ticket/get-participant-ticket-summary.handler.js';
import { ListParticipantTicketsHandler } from './infra/http/ticket/list-participant-tickets.handler.js';
import { CheckInTicketHandler } from './infra/http/check-in/check-in-ticket.handler.js';
import { GetOperationalPanelHandler } from './infra/http/check-in/get-operational-panel.handler.js';
import {
  F02AuthorizationProbeHandler,
} from './infra/http/authorization/f02-authorization-probe.handler.js';
import { buildHttpRoutes } from './infra/http/index.js';
import { buildFastifyServer } from './infra/http/fastify-server.js';
import { SessionAuthenticationMiddleware } from './infra/http/middleware/auth.js';
import { PartnerApiKeyMiddleware } from './infra/http/middleware/partner-api-key.js';
import { SameOriginMiddleware } from './infra/http/middleware/same-origin.js';
import { JobPrismaRepository } from './infra/repository/foundation/job.prisma.repository.js';
import { Argon2PasswordGateway } from './infra/gateway/argon2-password.gateway.js';
import { CryptoSessionTokenGateway } from './infra/gateway/crypto-session-token.gateway.js';
import { PrismaUnitOfWork } from './infra/persistence/prisma-unit-of-work.js';
import { UserPrismaRepository } from './infra/repository/identity/user.prisma.repository.js';
import { SessionPrismaRepository } from './infra/repository/session/session.prisma.repository.js';
import { PaymentJobWorker } from './infra/worker/payment-job.worker.js';
import { ProcessPaymentJobUseCase } from './usecase/foundation/process-payment-job.usecase.js';
import { GetFoundationPreparationUseCase } from './usecase/foundation/get-foundation-preparation.usecase.js';
import { GetHealthUseCase } from './usecase/health/get-health.usecase.js';
import { AuthenticateUseCase } from './usecase/identity/authenticate.usecase.js';
import { RegisterParticipantUseCase } from './usecase/identity/register-participant.usecase.js';
import { ResolveSessionUseCase } from './usecase/session/resolve-session.usecase.js';
import { RevokeSessionUseCase } from './usecase/session/revoke-session.usecase.js';
import { EventOwnershipAuthorizer } from './domain/authorization/event-ownership.gateway.js';
import { AuthorizeEventOwnerUseCase } from './usecase/authorization/authorize-event-owner.usecase.js';
import type { AuthorizationProbeResource } from './usecase/authorization/read-f02-authorization-resources.dto.js';
import { ReadF02AuthorizationResourcesUseCase } from './usecase/authorization/read-f02-authorization-resources.usecase.js';
import { CreateEventUseCase } from './usecase/event/create-event.usecase.js';
import { ListOwnerEventsUseCase } from './usecase/event/list-owner-events.usecase.js';
import { GetOwnerEventUseCase } from './usecase/event/get-owner-event.usecase.js';
import { UpdateEventUseCase } from './usecase/event/update-event.usecase.js';
import { PublishEventUseCase } from './usecase/event/publish-event.usecase.js';
import { ListPublicEventsUseCase } from './usecase/event/list-public-events.usecase.js';
import { CancelEventUseCase } from './usecase/event/cancel-event.usecase.js';
import { ListPartnerEventsUseCase } from './usecase/partner/list-partner-events.usecase.js';
import { CreatePartnerPurchaseUseCase } from './usecase/partner/create-partner-purchase.usecase.js';
import { GetPartnerTicketUseCase } from './usecase/partner/get-partner-ticket.usecase.js';
import { AuthorizeEventMutationUseCase } from './usecase/event/authorize-event-mutation.usecase.js';
import { EventPrismaRepository } from './infra/repository/event/event.prisma.repository.js';
import { EventCancellationPrismaRepository } from './infra/repository/event/event-cancellation.prisma-repository.js';
import { EventPrismaQueries } from './infra/queries/event/event.prisma-queries.js';
import { PartnerEventPrismaQueries } from './infra/queries/partner/partner-event.prisma-queries.js';
import { PartnerTicketPrismaQueries } from './infra/queries/partner/partner-ticket.prisma-queries.js';
import { TicketPrismaQueries } from './infra/queries/ticket/ticket.prisma-queries.js';
import { TicketPrismaRepository } from './infra/repository/ticket/ticket.prisma.repository.js';
import { TicketReservationPrismaRepository } from './infra/repository/ticket/ticket-reservation.prisma.repository.js';
import { ReserveTicketUseCase } from './usecase/ticket/reserve-ticket.usecase.js';
import { ApplyGatewayDecisionUseCase } from './usecase/ticket/apply-gateway-decision.usecase.js';
import { ProcessPaymentJobUseCase as ProcessTicketPaymentJobUseCase } from './usecase/ticket/process-payment-job.usecase.js';
import { AuthorizeTicketPurchaseUseCase } from './usecase/ticket/authorize-ticket-purchase.usecase.js';
import { GetTicketSummaryUseCase } from './usecase/ticket/get-ticket-summary.usecase.js';
import { GetParticipantTicketSummaryUseCase } from './usecase/ticket/get-participant-ticket-summary.usecase.js';
import { ListParticipantTicketsUseCase } from './usecase/ticket/list-participant-tickets.usecase.js';
import { CheckInPrismaGateway } from './infra/gateway/check-in.prisma-gateway.js';
import { EventOperationsPrismaQueries } from './infra/queries/check-in/event-operations.prisma-queries.js';
import { CheckInTicketUseCase } from './usecase/check-in/check-in-ticket.usecase.js';
import { GetOperationalPanelUseCase } from './usecase/check-in/get-operational-panel.usecase.js';

export type BootstrapDependencies = {
  databaseHealth?: DatabaseHealthGateway;
};

export function resolveAuthorizationFixturePath(moduleUrl: string): string {
  const relativePath = moduleUrl.includes('/dist/src/')
    ? '../../../../tests/fixtures/f02/authorization-resources.json'
    : '../../../tests/fixtures/f02/authorization-resources.json';
  return fileURLToPath(new URL(relativePath, moduleUrl));
}

export async function bootstrap(
  dependencies: BootstrapDependencies = {},
): Promise<FastifyInstance> {
  const runtime = await createRuntime(dependencies);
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
    ...runtime.identityHandlers,
    ...(runtime.authorizationProbeHandler
      ? { authorizationProbeHandler: runtime.authorizationProbeHandler }
      : {}),
    ...(runtime.eventHandlers ?? {}),
    ...(runtime.partnerHandlers ?? {}),
    ...(runtime.reserveTicket
      ? {
          reserveWebTicketHandler: new ReserveWebTicketHandler(
            runtime.reserveTicket,
            new AuthorizeTicketPurchaseUseCase(),
          ),
        }
      : {}),
    ...(runtime.reserveTicket && config.f04ReservationProbeEnabled
      ? {
          reserveTicketProbeHandler: new ReserveTicketProbeHandler(
            runtime.reserveTicket,
          ),
        }
      : {}),
    ...(runtime.getTicketSummary && config.f04ReservationProbeEnabled
      ? {
          getTicketSummaryHandler: new GetTicketSummaryHandler(
            runtime.getTicketSummary,
          ),
        }
      : {}),
    ...(runtime.getParticipantTicketSummary
      ? {
          getParticipantTicketSummaryHandler:
            new GetParticipantTicketSummaryHandler(
              runtime.getParticipantTicketSummary,
              new AuthorizeTicketPurchaseUseCase(),
            ),
        }
      : {}),
    ...(runtime.listParticipantTickets
      ? {
          listParticipantTicketsHandler:
            new ListParticipantTicketsHandler(
              runtime.listParticipantTickets,
            ),
        }
      : {}),
    ...(runtime.checkInTicketHandler
      ? {
          checkInTicketHandler: runtime.checkInTicketHandler,
          getOperationalPanelHandler: runtime.getOperationalPanelHandler,
        }
      : {}),
  });
  const app = buildFastifyServer({
    routes,
    logger: { level: config.logLevel },
    ...(runtime.sessionAuthentication
      ? { sessionAuthentication: runtime.sessionAuthentication }
      : {}),
    ...(runtime.sameOrigin ? { sameOrigin: runtime.sameOrigin } : {}),
    partnerApiKeyAuthentication: new PartnerApiKeyMiddleware(
      config.partnerApiKey,
    ),
  });

  app.addHook('onReady', async () => runtime.worker.start());
  app.addHook('onClose', async () => runtime.close());

  return app;
}

async function createRuntime(dependencies: BootstrapDependencies): Promise<{
  databaseHealth: DatabaseHealthGateway;
  worker: Pick<PaymentJobWorker, 'isRunning' | 'start' | 'stop'>;
  identityHandlers?: {
    registerParticipantHandler: RegisterParticipantHandler;
    authenticateHandler: AuthenticateHandler;
    getSessionHandler: GetSessionHandler;
    revokeSessionHandler: RevokeSessionHandler;
  };
  authorizationProbeHandler?: F02AuthorizationProbeHandler;
  eventHandlers?: {
    createEventHandler: CreateEventHandler;
    listOwnerEventsHandler: ListOwnerEventsHandler;
    getOwnerEventHandler: GetOwnerEventHandler;
    updateEventHandler: UpdateEventHandler;
    publishEventHandler: PublishEventHandler;
    listPublicEventsHandler: ListPublicEventsHandler;
    cancelEventHandler: CancelEventHandler;
    partnerCatalogProbeHandler?: ListPartnerCatalogProbeHandler;
    operationalSnapshotProbeHandler?: GetOperationalSnapshotProbeHandler;
    checkInProbeHandler?: CheckInProbeHandler;
  };
  partnerHandlers?: {
    listEventsHandler: ListEventsHandler;
    createPurchaseHandler: CreatePurchaseHandler;
    getTicketHandler: GetTicketHandler;
  };
  sessionAuthentication?: SessionAuthenticationMiddleware;
  sameOrigin?: SameOriginMiddleware;
  reserveTicket?: ReserveTicketUseCase;
  getTicketSummary?: GetTicketSummaryUseCase;
  getParticipantTicketSummary?: GetParticipantTicketSummaryUseCase;
  listParticipantTickets?: ListParticipantTicketsUseCase;
  checkInTicketHandler?: CheckInTicketHandler;
  getOperationalPanelHandler?: GetOperationalPanelHandler;
  close: () => Promise<void>;
}> {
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
  const paymentJobRepository = new JobPrismaRepository(prisma, undefined, true);
  const paymentGateway = new SimulatedPaymentGateway({
    ...(config.gatewayShortDelayMs === undefined
      ? {}
      : { shortDelayMs: config.gatewayShortDelayMs }),
    ...(config.gatewayLongDelayMs === undefined
      ? {}
      : { longDelayMs: config.gatewayLongDelayMs }),
  });
  const processPaymentJob = new ProcessPaymentJobUseCase(paymentGateway);
  const ticketRepository = new TicketPrismaRepository(prisma);
  const processTicketPaymentJob = new ProcessTicketPaymentJobUseCase(
    paymentGateway,
    new ApplyGatewayDecisionUseCase(ticketRepository),
  );
  const workerOptions = {
    concurrency: config.paymentWorkerConcurrency,
    pollIntervalMs: config.paymentWorkerPollIntervalMs,
    retryDelayMs: config.paymentWorkerRetryDelayMs,
  };
  const legacyWorker = new PaymentJobWorker(
    jobRepository,
    processPaymentJob,
    workerOptions,
  );
  const paymentWorker = new PaymentJobWorker(
    paymentJobRepository,
    processTicketPaymentJob,
    workerOptions,
  );
  const worker = {
    start: (): void => {
      legacyWorker.start();
      paymentWorker.start();
    },
    stop: async (): Promise<void> => {
      await Promise.all([legacyWorker.stop(), paymentWorker.stop()]);
    },
    isRunning: (): boolean =>
      legacyWorker.isRunning() && paymentWorker.isRunning(),
  };
  const userRepository = new UserPrismaRepository(prisma);
  const sessionRepository = new SessionPrismaRepository(prisma);
  const passwordHasher = await Argon2PasswordGateway.create({
    memoryCost: config.passwordHashMemoryCost,
    timeCost: config.passwordHashTimeCost,
    parallelism: config.passwordHashParallelism,
  });
  const sessionTokens = new CryptoSessionTokenGateway();
  const unitOfWork = new PrismaUnitOfWork(prisma);
  const eventRepository = new EventPrismaRepository(prisma);
  const eventQueries = new EventPrismaQueries(prisma);
  const reserveTicket = new ReserveTicketUseCase(
    ticketRepository,
    new TicketReservationPrismaRepository(),
    unitOfWork,
  );
  const ticketQueries = new TicketPrismaQueries(prisma);
  const getTicketSummary = new GetTicketSummaryUseCase(ticketQueries);
  const getPartnerTicket = new GetPartnerTicketUseCase(
    new PartnerTicketPrismaQueries(ticketQueries),
  );
  const getParticipantTicketSummary =
    new GetParticipantTicketSummaryUseCase(
      ticketQueries,
    );
  const listParticipantTickets = new ListParticipantTicketsUseCase(
    ticketQueries,
  );
  const eventOperationsQueries = new EventOperationsPrismaQueries(prisma);
  const checkInTicketHandler = new CheckInTicketHandler(
    new CheckInTicketUseCase(
      eventOperationsQueries,
      new CheckInPrismaGateway(prisma, eventOperationsQueries),
    ),
  );
  const getOperationalPanelHandler = new GetOperationalPanelHandler(
    new GetOperationalPanelUseCase(eventOperationsQueries),
  );
  const registerParticipant = new RegisterParticipantUseCase(
    userRepository,
    sessionRepository,
    passwordHasher,
    sessionTokens,
    unitOfWork,
    config.sessionTtlSeconds,
  );
  const authenticate = new AuthenticateUseCase(
    userRepository,
    sessionRepository,
    passwordHasher,
    sessionTokens,
    unitOfWork,
    config.sessionTtlSeconds,
  );
  const resolveSession = new ResolveSessionUseCase(
    sessionRepository,
    userRepository,
    sessionTokens,
  );
  const revokeSession = new RevokeSessionUseCase(
    sessionRepository,
    sessionTokens,
  );
  const authorizeEventOwner = new AuthorizeEventOwnerUseCase(
    new EventOwnershipAuthorizer(),
  );
  const authorizationProbeHandler = config.f02AuthzProbeEnabled
    ? new F02AuthorizationProbeHandler(
        new ReadF02AuthorizationResourcesUseCase(
          authorizeEventOwner,
          await loadAuthorizationProbeResources(userRepository),
        ),
      )
    : undefined;
  const sessionCookie = {
    name: config.sessionCookieName,
    maxAgeSeconds: config.sessionTtlSeconds,
    secure: new URL(config.webBaseUrl).protocol === 'https:',
  };
  const authorizeEventMutation = new AuthorizeEventMutationUseCase();
  const createEvent = new CreateEventUseCase(
    eventRepository,
    () => new Date(),
    authorizeEventMutation,
  );
  const listOwnerEvents = new ListOwnerEventsUseCase(eventQueries);
  const getOwnerEvent = new GetOwnerEventUseCase(eventQueries);
  const updateEvent = new UpdateEventUseCase(
    eventRepository,
    authorizeEventOwner,
    () => new Date(),
    unitOfWork,
    authorizeEventMutation,
  );
  const publishEvent = new PublishEventUseCase(
    eventRepository,
    authorizeEventOwner,
    () => new Date(),
    unitOfWork,
    authorizeEventMutation,
  );
  const listPublicEvents = new ListPublicEventsUseCase(eventQueries);
  const cancelEvent = new CancelEventUseCase(
    new EventCancellationPrismaRepository(prisma),
    () => new Date(),
    authorizeEventMutation,
  );
  const listPartnerEvents = new ListPartnerEventsUseCase(
    new PartnerEventPrismaQueries(eventQueries),
  );
  const createPartnerPurchase =
    new CreatePartnerPurchaseUseCase(reserveTicket);
  return {
    databaseHealth: new PrismaDatabaseHealthGateway(prisma),
    worker,
    identityHandlers: {
      registerParticipantHandler: new RegisterParticipantHandler(
        registerParticipant,
        sessionCookie,
      ),
      authenticateHandler: new AuthenticateHandler(
        authenticate,
        sessionCookie,
      ),
      getSessionHandler: new GetSessionHandler(),
      revokeSessionHandler: new RevokeSessionHandler(
        revokeSession,
        sessionCookie,
      ),
    },
    ...(authorizationProbeHandler ? { authorizationProbeHandler } : {}),
    sessionAuthentication: new SessionAuthenticationMiddleware(
      resolveSession,
      sessionCookie.name,
    ),
    sameOrigin: new SameOriginMiddleware(config.webBaseUrl),
    reserveTicket,
    getTicketSummary,
    getParticipantTicketSummary,
    listParticipantTickets,
    checkInTicketHandler,
    getOperationalPanelHandler,
    eventHandlers: {
      createEventHandler: new CreateEventHandler(
        createEvent,
        authorizeEventMutation,
      ),
      listOwnerEventsHandler: new ListOwnerEventsHandler(listOwnerEvents),
      getOwnerEventHandler: new GetOwnerEventHandler(getOwnerEvent),
      updateEventHandler: new UpdateEventHandler(
        updateEvent,
        authorizeEventMutation,
      ),
      publishEventHandler: new PublishEventHandler(publishEvent),
      listPublicEventsHandler: new ListPublicEventsHandler(listPublicEvents),
      cancelEventHandler: new CancelEventHandler(cancelEvent),
      ...(config.f08PreparationProbesEnabled
        ? {
            partnerCatalogProbeHandler:
              new ListPartnerCatalogProbeHandler(eventQueries),
            operationalSnapshotProbeHandler:
              new GetOperationalSnapshotProbeHandler(eventQueries),
            checkInProbeHandler: new CheckInProbeHandler(eventQueries),
          }
        : {}),
    },
    partnerHandlers: {
      listEventsHandler: new ListEventsHandler(listPartnerEvents),
      createPurchaseHandler: new CreatePurchaseHandler(
        createPartnerPurchase,
      ),
      getTicketHandler: new GetTicketHandler(getPartnerTicket),
    },
    close: async () => {
      await worker.stop();
      await prisma.$disconnect();
    },
  };
}

const authorizationProbeResourcesSchema = z
  .array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      ownerEmail: z.email(),
    }),
  )
  .min(1);

async function loadAuthorizationProbeResources(
  userRepository: UserRepository,
): Promise<
  AuthorizationProbeResource[]
> {
  const fixturePath = resolveAuthorizationFixturePath(import.meta.url);
  const parsed: unknown = JSON.parse(await readFile(fixturePath, 'utf8'));
  const fixtures = authorizationProbeResourcesSchema.parse(parsed);
  return Promise.all(
    fixtures.map(async (fixture) => {
      const owner = await userRepository.findByEmail(fixture.ownerEmail);
      if (!owner || owner.role !== 'organizer') {
        throw new Error(
          `Authorization fixture organizer is missing: ${fixture.ownerEmail}`,
        );
      }

      return {
        id: fixture.id,
        name: fixture.name,
        ownerId: owner.id,
      };
    }),
  );
}

async function start(): Promise<void> {
  const app = await bootstrap();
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
