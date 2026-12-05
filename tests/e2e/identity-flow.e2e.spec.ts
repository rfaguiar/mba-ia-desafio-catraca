import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test, type Page } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { verify } from 'argon2';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const exec = promisify(execFile);
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
const email = `phase-5-${Date.now()}@example.com`;
const name = 'Pessoa da Fase 5';
const password = 'SenhaSegura123';

const adapter = new PrismaPg({
  connectionString: databaseUrl(),
});
const prisma = new PrismaClient({ adapter });
const sensitiveValues: string[] = [];

test.describe.serial('F02 identity and foundation flow', () => {
  test.afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  test('registration remains authenticated after reload over the F01 harness', async ({
    context,
    page,
  }) => {
    const applicationRequests: string[] = [];

    page.on('request', (request) => {
      const url = new URL(request.url());
      if (['http:', 'https:'].includes(url.protocol)) {
        applicationRequests.push(url.origin);
      }
    });

    await page.goto('/register');
    await page.getByLabel('Nome').fill(name);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Criar conta' }).click();

    await expect(page).toHaveURL(/\/$/u);
    await expect(page.getByText(name)).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await page.reload();
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();

    const sessionCookie = (await context.cookies()).find(
      (cookie) => cookie.name === 'catraca_session',
    );
    expect(sessionCookie).toEqual(
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
        secure: false,
      }),
    );
    expect(await page.evaluate(() => document.cookie)).toBe('');

    const storage = await page.evaluate(() => ({
      local: [...Array(localStorage.length)].map((_, index) => ({
        key: localStorage.key(index),
        value: localStorage.getItem(localStorage.key(index) ?? ''),
      })),
      session: [...Array(sessionStorage.length)].map((_, index) => ({
        key: sessionStorage.key(index),
        value: sessionStorage.getItem(sessionStorage.key(index) ?? ''),
      })),
    }));
    const sessionBody = await page.evaluate(async () => {
      const response = await fetch('/api/auth/session', {
        credentials: 'include',
      });
      return response.text();
    });
    const publicState = JSON.stringify({
      html: await page.content(),
      responses: [sessionBody],
      storage,
    });
    expect(publicState).not.toContain(password);
    expect(publicState).not.toContain(sessionCookie?.value);
    expect(publicState).not.toContain(process.env['BACKEND_BASE_URL'] ?? '');
    expect(new Set(applicationRequests)).toEqual(
      new Set([new URL(webBaseUrl).origin]),
    );

    const persistedUser = await prisma.user.findUnique({
      where: { email },
      include: { sessions: true },
    });
    expect(persistedUser).toEqual(
      expect.objectContaining({
        name,
        email,
        role: 'participant',
      }),
    );
    expect(persistedUser?.passwordHash).not.toBe(password);
    await expect(verify(persistedUser?.passwordHash ?? '', password)).resolves.toBe(
      true,
    );
    expect(persistedUser?.sessions).toHaveLength(1);
    expect(persistedUser?.sessions[0]?.revokedAt).toBeNull();
    expect(persistedUser?.sessions[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(persistedUser?.sessions[0]?.tokenHash).not.toBe(sessionCookie?.value);

    sensitiveValues.push(
      password,
      sessionCookie?.value ?? '',
      persistedUser?.passwordHash ?? '',
      persistedUser?.sessions[0]?.tokenHash ?? '',
    );

    await expectSeedAccountsToRemainImmutable();
  });

  test('login and logout the created participant without restoring the old session', async ({
    context,
    page,
  }) => {
    await login(page, email, password, '/');
    await expect(page.getByText(name)).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/u);
    expect(
      (await context.cookies()).some(
        (cookie) => cookie.name === 'catraca_session',
      ),
    ).toBe(false);

    await page.goto('/organizer');
    await expect(page).toHaveURL(/\/login\?next=%2Forganizer$/u);

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Acesso negado')).toBeVisible();

    const persistedUser = await prisma.user.findUnique({
      where: { email },
      include: { sessions: { orderBy: { createdAt: 'desc' } } },
    });
    expect(persistedUser?.sessions).toHaveLength(3);
    expect(persistedUser?.sessions[0]?.revokedAt).toBeNull();
    expect(
      persistedUser?.sessions.slice(1).some((session) => session.revokedAt),
    ).toBe(true);
    await expectSeedAccountsToRemainImmutable();
  });

  test('credentials, opaque tokens and response cookies stay out of runtime logs', async () => {
    const { stdout, stderr } = await exec(
      'docker',
      ['compose', 'logs', '--no-color', '--since', '30m', 'backend', 'web'],
      {
        cwd: new URL('../..', import.meta.url),
        env: process.env,
        maxBuffer: 20 * 1024 * 1024,
      },
    );
    const logs = `${stdout}\n${stderr}`;

    expect(logs).not.toMatch(/set-cookie/i);
    for (const value of sensitiveValues.filter(Boolean)) {
      expect(logs).not.toContain(value);
    }
  });
});

async function login(
  page: Page,
  loginEmail: string,
  loginPassword: string,
  next: string,
): Promise<void> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('E-mail').fill(loginEmail);
  await page.getByLabel('Senha').fill(loginPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe(next);
}

async function expectSeedAccountsToRemainImmutable(): Promise<void> {
  const accounts = await prisma.user.findMany({
    where: {
      email: {
        in: [
          'organizer-a@catraca.local',
          'organizer-b@catraca.local',
          'participant@catraca.local',
        ],
      },
    },
    select: { email: true, role: true },
    orderBy: { email: 'asc' },
  });
  expect(accounts).toEqual([
    {
      email: 'organizer-a@catraca.local',
      role: 'organizer',
    },
    {
      email: 'organizer-b@catraca.local',
      role: 'organizer',
    },
    {
      email: 'participant@catraca.local',
      role: 'participant',
    },
  ]);
}

function databaseUrl(): string {
  const value = process.env['DATABASE_URL'];
  if (!value) throw new Error('DATABASE_URL is required for F02 E2E persistence');
  return value;
}
