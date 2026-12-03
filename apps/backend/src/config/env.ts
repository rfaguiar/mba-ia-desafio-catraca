import { z } from 'zod';

const schema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(4000),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  databaseUrl: z.string().min(1, 'DATABASE_URL is required'),
});

const parsed = schema.safeParse({
  port: process.env['BACKEND_PORT'] ?? process.env['PORT'],
  logLevel: process.env['LOG_LEVEL'],
  databaseUrl: process.env['DATABASE_URL'],
});

if (!parsed.success) {
  console.error('Invalid backend environment configuration');
  throw new Error('Invalid backend environment configuration');
}

export const config = Object.freeze(parsed.data);
