import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export async function runSeed(options?: {
  activateF04PaymentJobs?: boolean;
  resetF04Fixtures?: boolean;
}): Promise<void> {
  const script = options?.activateF04PaymentJobs
    ? 'prisma:seed:f04-payment-jobs'
    : options?.resetF04Fixtures
      ? 'prisma:reset:f04-fixtures'
      : 'prisma:seed';
  if (process.platform === 'win32') {
    await exec(process.env['ComSpec'] ?? 'cmd.exe', [
      '/d',
      '/s',
      '/c',
      `npm.cmd run ${script} --workspace @catraca/backend`,
    ], {
      cwd: process.cwd(),
      env: process.env,
    });
    return;
  }
  await exec(
    'npm',
    ['run', script, '--workspace', '@catraca/backend'],
    { cwd: process.cwd(), env: process.env },
  );
}
