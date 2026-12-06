import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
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

test.describe('F02 identity and foundation flow', () => {
  test.afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  test('completes registration, reload, login and logout over the F01 harness', async ({
    context,
    page,
  }) => {
    const applicationRequests: string[] = [];
    const applicationResponses: Array<{ url: string; body: string }> = [];
    const sensitiveValues = [password, 'SenhaIncorreta123'];

    await page.exposeFunction(
      'captureF02AuthResponse',
      async (url: string, body: string) => {
        applicationResponses.push({ url, body });
      },
    );
    await page.addInitScript(() => {
      type TestWindow = Window & {
        captureF02AuthResponse: (url: string, body: string) => Promise<void>;
      };

      const originalFetch = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const response = await originalFetch(...args);
        const requestUrl =
          args[0] instanceof Request
            ? new URL(args[0].url)
            : new URL(String(args[0]), window.location.href);
        if (requestUrl.pathname.startsWith('/api/auth/')) {
          const body = await response.clone().text();
          await (window as TestWindow).captureF02AuthResponse(
            requestUrl.href,
            body,
          );
        }
        return response;
      };
    });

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
    const persistedUser = await prisma.user.findUnique({
      where: { email },
      include: { sessions: true },
    });
    if (!persistedUser) {
      throw new Error('Registered participant was not persisted');
    }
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

    const registrationSessionBody = await readSessionResponse(page, {
      id: persistedUser.id,
      name,
      email,
      role: 'participant',
    });
    const publicState = JSON.stringify({
      html: await page.content(),
      responses: [registrationSessionBody, ...applicationResponses],
      storage,
    });
    expect(publicState).not.toContain(process.env['BACKEND_BASE_URL'] ?? '');
    expectOnlyWebOrigin(applicationRequests);

    sensitiveValues.push(
      sessionCookie?.value ?? '',
      persistedUser?.passwordHash ?? '',
      persistedUser?.sessions[0]?.tokenHash ?? '',
    );
    for (const value of sensitiveValues.filter(Boolean)) {
      expect(publicState).not.toContain(value);
    }

    await expectSeedAccountsToRemainImmutable();
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/u);
    expect(
      (await context.cookies()).some(
        (cookie) => cookie.name === 'catraca_session',
      ),
    ).toBe(false);
    await expectSessionRevoked(
      page,
      sessionCookie?.value ?? '',
      persistedUser?.sessions[0]?.tokenHash ?? '',
    );

    await page.goto('/organizer');
    await expect(page).toHaveURL(/\/login\?next=%2Forganizer$/u);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill('SenhaIncorreta123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    const wrongPasswordMessage = await page.locator('.form-error').textContent();
    await page.getByLabel('E-mail').fill('nao-existe@example.com');
    await page.getByLabel('Senha').fill('SenhaIncorreta123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.locator('.form-error')).toHaveText(
      wrongPasswordMessage ?? '',
    );
    await expect(page.locator('.form-error')).toHaveText(
      'E-mail ou senha inválidos',
    );

    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/organizer$/u);
    await expect(page.getByText('Acesso negado')).toBeVisible();

    const loginCookie = (await context.cookies()).find(
      (cookie) => cookie.name === 'catraca_session',
    );
    expect(loginCookie).toEqual(
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
      }),
    );
    const loggedInUser = await prisma.user.findUnique({
      where: { email },
      include: { sessions: { orderBy: { createdAt: 'desc' } } },
    });
    if (!loggedInUser) {
      throw new Error('Authenticated participant was not persisted');
    }
    expect(loggedInUser?.sessions).toHaveLength(2);
    expect(loggedInUser?.sessions[0]?.revokedAt).toBeNull();
    expect(loggedInUser?.sessions[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/u);
    expect(loggedInUser?.sessions[1]?.revokedAt).not.toBeNull();
    const loginSessionBody = await readSessionResponse(page, {
      id: loggedInUser.id,
      name,
      email,
      role: 'participant',
    });
    const loginPublicState = JSON.stringify({
      html: await page.content(),
      responses: [loginSessionBody, ...applicationResponses],
      storage: await page.evaluate(() => ({
        local: JSON.stringify(localStorage),
        session: JSON.stringify(sessionStorage),
      })),
    });
    sensitiveValues.push(
      loginCookie?.value ?? '',
      loggedInUser?.sessions[0]?.tokenHash ?? '',
    );
    expect(
      applicationResponses.map(
        (response) => new URL(response.url).pathname,
      ),
    ).toEqual(
      expect.arrayContaining([
        '/api/auth/register',
        '/api/auth/login',
        '/api/auth/session',
      ]),
    );
    for (const value of sensitiveValues.filter(Boolean)) {
      expect(loginPublicState).not.toContain(value);
    }

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/u);
    await expectSessionRevoked(
      page,
      loginCookie?.value ?? '',
      loggedInUser?.sessions[0]?.tokenHash ?? '',
    );
    await page.goto('/organizer');
    await expect(page).toHaveURL(/\/login\?next=%2Forganizer$/u);
    await expectSeedAccountsToRemainImmutable();
    expectOnlyWebOrigin(applicationRequests);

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

async function readSessionResponse(
  page: Page,
  expectedUser: {
    id: string;
    name: string;
    email: string;
    role: 'organizer' | 'participant';
  },
): Promise<string> {
  const result = await page.evaluate(async () => {
    const response = await fetch('/api/auth/session', {
      credentials: 'include',
    });
    return {
      status: response.status,
      body: await response.text(),
    };
  });

  expect(result.status).toBe(200);
  expect(JSON.parse(result.body)).toEqual({
    user: expectedUser,
  });
  return result.body;
}

function expectOnlyWebOrigin(applicationRequests: string[]): void {
  expect(new Set(applicationRequests)).toEqual(
    new Set([new URL(webBaseUrl).origin]),
  );
}

async function expectSessionRevoked(
  page: Page,
  token: string,
  persistedTokenHash: string,
): Promise<void> {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  expect(tokenHash).toBe(persistedTokenHash);

  const response = await page.request.get('/api/auth/session', {
    headers: { cookie: `catraca_session=${token}` },
  });
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: 'unauthenticated' });

  const session = await prisma.session.findUnique({
    where: { tokenHash },
  });
  expect(session?.revokedAt).not.toBeNull();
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
