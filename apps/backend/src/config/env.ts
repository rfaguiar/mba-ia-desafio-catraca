import { z } from 'zod';

export const webBaseUrlSchema = z.url().refine(isAllowedWebOrigin, {
  message: 'WEB_BASE_URL must use HTTPS or HTTP on loopback',
});

export const backendConfigSchema = z
  .object({
    nodeEnv: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    port: z.coerce.number().int().min(1).max(65535).default(4000),
    logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    webBaseUrl: webBaseUrlSchema,
    databaseUrl: z.string().min(1, 'DATABASE_URL is required'),
    partnerApiKey: z.string().min(32, 'PARTNER_API_KEY must be at least 32 characters'),
    sessionTtlSeconds: z.coerce
      .number()
      .int()
      .positive()
      .default(604_800),
    sessionCookieName: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9_-]+$/u)
      .default('catraca_session'),
    passwordHashMemoryCost: z.coerce.number().int().min(8).default(65_536),
    passwordHashTimeCost: z.coerce.number().int().positive().default(3),
    passwordHashParallelism: z.coerce.number().int().positive().default(1),
    f02AuthzProbeEnabled: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    f04ReservationProbeEnabled: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    cancellationTimeoutMs: z.coerce
      .number()
      .int()
      .positive()
      .default(10_000),
    f08PreparationProbesEnabled: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    gatewayMode: z.literal('simulated').default('simulated'),
    gatewayShortDelayMs: z.coerce.number().int().positive().optional(),
    gatewayLongDelayMs: z.coerce.number().int().positive().optional(),
    paymentWorkerConcurrency: z.coerce
      .number()
      .int()
      .positive()
      .max(64)
      .default(8),
    paymentWorkerPollIntervalMs: z.coerce
      .number()
      .int()
      .positive()
      .default(1_000),
    paymentWorkerRetryDelayMs: z.coerce
      .number()
      .int()
      .positive()
      .default(5_000),
  })
  .refine(
    (value) =>
      value.nodeEnv === 'test' ||
      (value.gatewayShortDelayMs === undefined &&
        value.gatewayLongDelayMs === undefined),
    {
      message: 'Gateway delay overrides are restricted to test environments',
    },
  )
  .refine(
    (value) =>
      value.nodeEnv !== 'production' ||
      (!value.f02AuthzProbeEnabled &&
        !value.f04ReservationProbeEnabled &&
        !value.f08PreparationProbesEnabled),
    {
      message: 'Preparation probes are disabled in production',
    },
  );

const parsed = backendConfigSchema.safeParse({
  nodeEnv: process.env['NODE_ENV'],
  port: process.env['BACKEND_PORT'] ?? process.env['PORT'],
  logLevel: process.env['LOG_LEVEL'],
  webBaseUrl: process.env['WEB_BASE_URL'],
  databaseUrl: process.env['DATABASE_URL'],
  partnerApiKey: process.env['PARTNER_API_KEY'],
  sessionTtlSeconds: process.env['SESSION_TTL_SECONDS'],
  sessionCookieName: process.env['SESSION_COOKIE_NAME'],
  passwordHashMemoryCost: process.env['PASSWORD_HASH_MEMORY_COST'],
  passwordHashTimeCost: process.env['PASSWORD_HASH_TIME_COST'],
  passwordHashParallelism: process.env['PASSWORD_HASH_PARALLELISM'],
  f02AuthzProbeEnabled: process.env['F02_AUTHZ_PROBE_ENABLED'],
  f04ReservationProbeEnabled:
    process.env['F04_RESERVATION_PROBE_ENABLED'],
  cancellationTimeoutMs: process.env['CANCELLATION_TIMEOUT_MS'],
  f08PreparationProbesEnabled:
    process.env['F08_PREPARATION_PROBES_ENABLED'],
  gatewayMode: process.env['GATEWAY_MODE'],
  gatewayShortDelayMs: process.env['GATEWAY_SHORT_DELAY_MS'],
  gatewayLongDelayMs: process.env['GATEWAY_LONG_DELAY_MS'],
  paymentWorkerConcurrency: process.env['PAYMENT_WORKER_CONCURRENCY'],
  paymentWorkerPollIntervalMs: process.env['PAYMENT_WORKER_POLL_INTERVAL_MS'],
  paymentWorkerRetryDelayMs: process.env['PAYMENT_WORKER_RETRY_DELAY_MS'],
});

if (!parsed.success) {
  console.error('Invalid backend environment configuration');
  throw new Error('Invalid backend environment configuration');
}

export const config = Object.freeze(parsed.data);

function isAllowedWebOrigin(value: string): boolean {
  const url = new URL(value);
  if (url.protocol === 'https:') return true;
  if (url.protocol !== 'http:') return false;

  const hostname = url.hostname.replace(/^\[|\]$/gu, '');
  if (hostname === 'localhost' || hostname === '::1') return true;
  return /^127(?:\.\d{1,3}){3}$/u.test(hostname);
}
