import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { verify } from 'argon2';

const exec = promisify(execFile);
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';

test.describe.serial('F01 foundation', () => {
  test('browser uses only the web origin and forwards an HttpOnly cookie', async ({
    context,
    page,
  }) => {
    const applicationRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        applicationRequests.push(url.origin);
      }
    });

    await context.addCookies([
      {
        name: 'catraca_session',
        value: 'foundation-e2e',
        url: webBaseUrl,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: 'Catraca está pronta para receber as features.',
      }),
    ).toBeVisible();

    const result = await page.evaluate(async () => {
      const response = await fetch('/api/foundation/preparation?consumer=F02', {
        credentials: 'include',
      });
      return {
        body: await response.json(),
        forwarded: response.headers.get('x-foundation-session-forwarded'),
        visibleCookie: document.cookie,
      };
    });

    expect(result.forwarded).toBe('yes');
    expect(result.visibleCookie).toBe('');
    expect(result.body.consumer).toBe('F02');
    expect(new Set(applicationRequests)).toEqual(
      new Set([new URL(webBaseUrl).origin]),
    );
    await expect(context.cookies()).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'catraca_session',
          httpOnly: true,
        }),
      ]),
    );
  });

  test('supports up, down and up while preserving seeded accounts', async () => {
    test.setTimeout(8 * 60_000);

    const attemptsBeforeRestart = await expectSeedAuthenticatable();
    await runNpm('down');
    await expectUnreachable(webBaseUrl);
    await expectUnreachable(`${backendBaseUrl}/health`);

    await runNpm('up');
    await expectHealthy(webBaseUrl);
    await expectHealthy(`${backendBaseUrl}/health`);
    const attemptsAfterRestart = await expectSeedAuthenticatable();
    expect(attemptsAfterRestart).toBe(attemptsBeforeRestart);
  });

  test('rejects oversized request bodies at the web boundary', async ({
    request,
  }) => {
    const response = await request.post(
      '/api/foundation/preparation?consumer=F02',
      {
        data: Buffer.alloc(1024 * 1024 + 1, 'x'),
        headers: {
          'content-type': 'application/octet-stream',
        },
      },
    );

    expect(response.status()).toBe(413);
    expect(await response.json()).toEqual({ error: 'payload_too_large' });
  });
});

async function runNpm(command: 'up' | 'down'): Promise<void> {
  const { stdout, stderr } = await execNpm(command);
  expect(`${stdout}\n${stderr}`).not.toContain('Falha');
}

function execNpm(command: 'up' | 'down') {
  if (process.platform === 'win32') {
    const comspec = process.env['ComSpec'] ?? 'cmd.exe';
    return exec(comspec, ['/d', '/s', '/c', `npm.cmd run ${command}`], {
      cwd: new URL('../..', import.meta.url),
      env: process.env,
      maxBuffer: 20 * 1024 * 1024,
    });
  }

  return exec('npm', ['run', command], {
    cwd: new URL('../..', import.meta.url),
    env: process.env,
    maxBuffer: 20 * 1024 * 1024,
  });
}

async function expectHealthy(url: string): Promise<void> {
  const response = await fetch(url);
  expect(response.ok).toBe(true);
}

async function expectUnreachable(url: string): Promise<void> {
  await expect(fetch(url)).rejects.toThrow();
}

async function expectSeedAuthenticatable(): Promise<number> {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new Error('DATABASE_URL is required for seed verification');

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const users = await prisma.user.findMany({
      where: {
        email: {
          in: [
            'organizer-a@catraca.local',
            'organizer-b@catraca.local',
            'participant@catraca.local',
          ],
        },
      },
      select: {
        email: true,
        passwordHash: true,
      },
    });

    expect(users).toHaveLength(3);
    expect(new Set(users.map((user) => user.email)).size).toBe(3);
    for (const user of users) {
      await expect(verify(user.passwordHash, 'Catraca123!')).resolves.toBe(true);
    }

    const job = await waitForCompletedPreparationJob(prisma);
    expect(job.completedAt).not.toBeNull();
    expect(job.attempts).toBeGreaterThan(0);
    return job.attempts;
  } finally {
    await prisma.$disconnect();
  }
}

async function waitForCompletedPreparationJob(prisma: PrismaClient) {
  const id = '00000000-0000-4000-8000-000000000001';
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    const job = await prisma.foundationJob.findUnique({ where: { id } });
    if (job?.status === 'completed') return job;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error('Preparation job did not complete before the restart');
}
