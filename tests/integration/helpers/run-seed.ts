import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export function testDatabaseUrl(): string {
  return testEnvironment('DATABASE_URL');
}

export function testEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests`);
  return value;
}

export async function runSeed(options?: {
  activateF08CancellationFixtures?: boolean;
  activateF04PaymentJobs?: boolean;
  databaseUrl?: string;
  resetF04Fixtures?: boolean;
  resetF05Fixtures?: boolean;
  resetF06Fixtures?: boolean;
}): Promise<void> {
  const script = options?.activateF04PaymentJobs
    ? 'prisma:seed:f04-payment-jobs'
    : options?.activateF08CancellationFixtures
      ? 'prisma:seed:f08-cancellation-fixtures'
    : options?.resetF04Fixtures
      ? 'prisma:reset:f04-fixtures'
      : options?.resetF06Fixtures
        ? 'prisma:reset:f06-fixtures'
        : 'prisma:seed';
  if (process.platform === 'win32') {
    await exec(process.env['ComSpec'] ?? 'cmd.exe', [
      '/d',
      '/s',
      '/c',
      `npm.cmd run ${script} --workspace @catraca/backend`,
    ], {
      cwd: process.cwd(),
      env: databaseEnvironment(
        options?.databaseUrl,
        options?.resetF05Fixtures,
      ),
    });
    return;
  }
  await exec(
    'npm',
    ['run', script, '--workspace', '@catraca/backend'],
    {
      cwd: process.cwd(),
      env: databaseEnvironment(
        options?.databaseUrl,
        options?.resetF05Fixtures,
      ),
    },
  );
}

export async function runMigrations(databaseUrl: string): Promise<void> {
  if (process.platform === 'win32') {
    await exec(process.env['ComSpec'] ?? 'cmd.exe', [
      '/d',
      '/s',
      '/c',
      'npm.cmd run prisma:migrate:deploy --workspace @catraca/backend',
    ], {
      cwd: process.cwd(),
      env: databaseEnvironment(databaseUrl),
    });
    return;
  }
  await exec(
    'npm',
    ['run', 'prisma:migrate:deploy', '--workspace', '@catraca/backend'],
    { cwd: process.cwd(), env: databaseEnvironment(databaseUrl) },
  );
}

function databaseEnvironment(
  databaseUrl?: string,
  resetF05Fixtures = false,
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ...(databaseUrl ? { DATABASE_URL: databaseUrl } : {}),
    ...(resetF05Fixtures ? { RESET_F05_FIXTURES: 'true' } : {}),
  };
}
