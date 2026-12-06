import { afterAll, describe, expect, test } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { verify } from 'argon2';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
const backendBaseUrl =
  process.env['BACKEND_BASE_URL'] ?? 'http://127.0.0.1:4000';
const webBaseUrl = process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000';
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for F01 to F02 integration');
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const password = 'Catraca123!';
const issuedCookies = new Set<string>();
const requiredMigrations = [
  '20261203125200_foundation',
  '20261204131000_identity_sessions',
] as const;
const seedAccounts = [
  {
    email: 'organizer-a@catraca.local',
    name: 'Organizador A',
    role: 'organizer',
  },
  {
    email: 'organizer-b@catraca.local',
    name: 'Organizador B',
    role: 'organizer',
  },
  {
    email: 'participant@catraca.local',
    name: 'Participante',
    role: 'participant',
  },
] as const;

describe('F01 foundation to F02 identity integration', () => {
  afterAll(async () => {
    const cleanupErrors: unknown[] = [];

    try {
      for (const cookie of issuedCookies) {
        try {
          const response = await fetch(`${backendBaseUrl}/api/auth/logout`, {
            method: 'POST',
            headers: {
              cookie,
              origin: webBaseUrl,
            },
          });
          if (response.status !== 204) {
            cleanupErrors.push(
              new Error(
                `Logout cleanup returned ${response.status} for ${cookie.split('=', 1)[0]}`,
              ),
            );
          }
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
    } finally {
      try {
        await prisma.$disconnect();
      } catch (error) {
        cleanupErrors.push(error);
      }
    }

    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'F02 integration cleanup failed');
    }
  });

  test('migrates, seeds and authenticates every documented account', async () => {
    const migrations = await prisma.$queryRaw<
      Array<{ migration_name: string; finished_at: Date | null }>
    >`
      SELECT migration_name, finished_at
      FROM "_prisma_migrations"
      ORDER BY started_at
    `;
    for (const requiredMigration of requiredMigrations) {
      expect(
        migrations.find(
          (migration) =>
            migration.migration_name === requiredMigration &&
            migration.finished_at !== null,
        ),
      ).toBeDefined();
    }

    const users = await prisma.user.findMany({
      where: { email: { in: seedAccounts.map((account) => account.email) } },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
      },
      orderBy: { email: 'asc' },
    });
    expect(users).toHaveLength(seedAccounts.length);
    for (const account of seedAccounts) {
      const user = users.find((candidate) => candidate.email === account.email);
      expect(user).toEqual(
        expect.objectContaining({
          email: account.email,
          name: account.name,
          role: account.role,
        }),
      );
      expect(user?.passwordHash).not.toBe(password);
      await expect(verify(user?.passwordHash ?? '', password)).resolves.toBe(
        true,
      );

      const loginResponse = await fetch(`${backendBaseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: webBaseUrl,
        },
        body: JSON.stringify({ email: account.email, password }),
      });
      const cookie = loginResponse.headers.get('set-cookie')?.split(';', 1)[0];
      if (cookie) issuedCookies.add(cookie);
      expect(loginResponse.status).toBe(200);
      expect(await loginResponse.json()).toEqual({
        user: {
          id: user?.id,
          name: account.name,
          email: account.email,
          role: account.role,
        },
      });

      expect(cookie).toMatch(/^catraca_session=/u);

      const sessionResponse = await fetch(`${backendBaseUrl}/api/auth/session`, {
        headers: { cookie: cookie ?? '' },
      });
      expect(sessionResponse.status).toBe(200);

      const logoutResponse = await fetch(`${backendBaseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          cookie: cookie ?? '',
          origin: webBaseUrl,
        },
      });
      expect(logoutResponse.status).toBe(204);

      const staleSessionResponse = await fetch(
        `${backendBaseUrl}/api/auth/session`,
        {
          headers: { cookie: cookie ?? '' },
        },
      );
      expect(staleSessionResponse.status).toBe(401);
    }
  });
});
