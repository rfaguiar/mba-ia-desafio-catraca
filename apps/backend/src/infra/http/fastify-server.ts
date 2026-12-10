import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  LogController,
} from 'fastify';
import { AppError } from '../../domain/_shared/errors.js';
import { InternalAppError } from '../../domain/_shared/errors.js';
import { toHttpResponse } from './error-handler.js';
import type { SessionAuthenticationMiddleware } from './middleware/auth.js';
import type { PartnerApiKeyMiddleware } from './middleware/partner-api-key.js';
import type { SameOriginMiddleware } from './middleware/same-origin.js';
import type { HttpMethod, HttpRequest, HttpRoute } from './types.js';

const partnerApiPrefix = '/api/partner';
type FastifyLoggerInput = {
  level: 'debug' | 'info' | 'warn' | 'error';
  stream?: {
    write(message: string): void;
  };
};

type BuildFastifyServerInput = {
  routes: HttpRoute[];
  sessionAuthentication?: Pick<
    SessionAuthenticationMiddleware,
    'authenticate'
  >;
  sameOrigin?: Pick<SameOriginMiddleware, 'assertAllowed'>;
  partnerApiKeyAuthentication?: Pick<PartnerApiKeyMiddleware, 'authenticate'>;
  logger: FastifyLoggerInput;
};

export const fastifyLogRedaction = {
  paths: [
    'cardNumber',
    'cardSuffix',
    'payload.cardNumber',
    'payload.cardSuffix',
    'job.payload.cardNumber',
    'job.payload.cardSuffix',
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers.x-api-key',
    'req.body.password',
    'req.body.token',
    'req.body.cardNumber',
    'req.body.cardSuffix',
    'req.body.payload.cardNumber',
    'req.body.payload.cardSuffix',
    '*.password',
    '*.secret',
    '*.token',
    '*.cardNumber',
    '*.cardSuffix',
  ],
  censor: '[REDACTED]',
};

export function buildFastifyServer(input: BuildFastifyServerInput): FastifyInstance {
  ensureAuthenticationConfigured(input);
  const app = Fastify({
    logController: new LogController({
      disableRequestLogging: true,
    }),
    logger: {
      level: input.logger.level,
      redact: fastifyLogRedaction,
      ...(input.logger.stream ? { stream: input.logger.stream } : {}),
    },
  });

  registerErrorHandler(app);
  registerRoutes(
    app,
    input.routes,
    input.sessionAuthentication,
    input.sameOrigin,
    input.partnerApiKeyAuthentication,
  );
  return app;
}

function ensureAuthenticationConfigured(
  input: BuildFastifyServerInput,
): void {
  if (
    input.routes.some((route) => route.requiresAuthentication) &&
    !input.sessionAuthentication
  ) {
    throw new InternalAppError(
      'Session authentication is not configured for protected routes',
    );
  }
  if (
    input.routes.some((route) => route.requiresSameOrigin) &&
    !input.sameOrigin
  ) {
    throw new InternalAppError(
      'Same-origin validation is not configured for mutations',
    );
  }
  if (
    input.routes.some(isPartnerRoute) &&
    !input.partnerApiKeyAuthentication
  ) {
    throw new InternalAppError(
      'Partner API key authentication is not configured',
    );
  }
}

function registerRoutes(
  app: FastifyInstance,
  routes: HttpRoute[],
  sessionAuthentication:
    | Pick<SessionAuthenticationMiddleware, 'authenticate'>
    | undefined,
  sameOrigin: Pick<SameOriginMiddleware, 'assertAllowed'> | undefined,
  partnerApiKeyAuthentication:
    | Pick<PartnerApiKeyMiddleware, 'authenticate'>
    | undefined,
): void {
  registerRouteSet(
    app,
    routes.filter((route) => !isPartnerRoute(route)),
    sessionAuthentication,
    sameOrigin,
  );

  const partnerRoutes = routes.filter(isPartnerRoute);
  if (partnerRoutes.length === 0) return;

  app.register(
    (partnerApp) => {
      partnerApp.addHook('onRequest', async (request) => {
        if (!partnerApiKeyAuthentication) throw new InternalAppError();
        partnerApiKeyAuthentication.authenticate(request);
      });
      registerRouteSet(
        partnerApp,
        partnerRoutes.map((route) => ({
          ...route,
          path: route.path.slice(partnerApiPrefix.length) || '/',
        })),
        sessionAuthentication,
        sameOrigin,
      );
    },
    { prefix: partnerApiPrefix },
  );
}

function registerRouteSet(
  app: FastifyInstance,
  routes: HttpRoute[],
  sessionAuthentication:
    | Pick<SessionAuthenticationMiddleware, 'authenticate'>
    | undefined,
  sameOrigin: Pick<SameOriginMiddleware, 'assertAllowed'> | undefined,
): void {
  for (const route of routes) {
    app.route({
      method: route.method,
      url: route.path,
      handler: async (request, reply) =>
        handleRoute(
          route,
          request,
          reply,
          sessionAuthentication,
          sameOrigin,
        ),
    });
  }
}

function isPartnerRoute(route: HttpRoute): boolean {
  return (
    route.path === partnerApiPrefix ||
    route.path.startsWith(`${partnerApiPrefix}/`)
  );
}

function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const response = toHttpResponse(error, {
      method: request.method,
      path: request.url,
    });

    if (response.status < 500) {
      request.log.warn(
        {
          errorCode: error instanceof AppError ? error.code : clientErrorName(error),
          method: request.method,
          url: logRoute(request),
        },
        'request rejected',
      );
    } else {
      request.log.error(
        {
          errorName: getErrorName(error),
          method: request.method,
          url: logRoute(request),
        },
        'request failed',
      );
    }

    void reply.status(response.status).send(response.body);
  });
}

function logRoute(request: FastifyRequest): string {
  return request.routeOptions.url ?? 'unmatched';
}

function getErrorName(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

function clientErrorName(error: unknown): string {
  if (!error || typeof error !== 'object') return 'client_error';
  const code = Reflect.get(error, 'code');
  return typeof code === 'string' ? code : 'client_error';
}

async function handleRoute(
  route: HttpRoute,
  request: FastifyRequest,
  reply: FastifyReply,
  sessionAuthentication:
    | Pick<SessionAuthenticationMiddleware, 'authenticate'>
    | undefined,
  sameOrigin: Pick<SameOriginMiddleware, 'assertAllowed'> | undefined,
): Promise<unknown> {
  const httpRequest = toHttpRequest(route.method, request);
  if (route.requiresAuthentication) {
    if (!sessionAuthentication) throw new InternalAppError();
    httpRequest.principal = await sessionAuthentication.authenticate(httpRequest);
  }
  if (route.requiresSameOrigin) {
    if (!sameOrigin) throw new InternalAppError();
    sameOrigin.assertAllowed(httpRequest);
  }
  const response = await route.handler.handle(httpRequest);

  if (response.status === 503) {
    request.log.error(
      {
        dependency: 'backend_readiness',
        method: request.method,
        url: logRoute(request),
      },
      'service not ready',
    );
  }

  void reply.status(response.status);
  setHeaders(reply, response.headers);
  return response.body ?? null;
}

function toHttpRequest(method: HttpMethod, request: FastifyRequest): HttpRequest {
  return {
    method,
    path: request.url,
    params: toStringRecord(request.params),
    query: toQueryRecord(request.query),
    body: request.body,
    headers: request.headers,
  };
}

function toStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {};
  return value as Record<string, string>;
}

function toQueryRecord(
  value: unknown,
): Record<string, string | string[] | undefined> {
  if (!value || typeof value !== 'object') return {};
  return value as Record<string, string | string[] | undefined>;
}

function setHeaders(
  reply: FastifyReply,
  headers: Record<string, string> | undefined,
): void {
  if (!headers) return;

  for (const [key, value] of Object.entries(headers)) {
    void reply.header(key, value);
  }
}
