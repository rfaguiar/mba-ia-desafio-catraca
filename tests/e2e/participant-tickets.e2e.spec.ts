import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for participant tickets E2E');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

test.afterEach(async ({ context }) => {
  const tokenHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => createHash('sha256').update(cookie.value).digest('hex'));
  if (tokenHashes.length > 0) {
    await prisma.session.deleteMany({
      where: { tokenHash: { in: tokenHashes } },
    });
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('protects My tickets and renders the participant empty state', async ({
  page,
}) => {
  await page.goto('/my-tickets');

  await expect(page).toHaveURL('/login?next=%2Fmy-tickets');
  await page.getByLabel('E-mail').fill('participant@catraca.local');
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL('/my-tickets');
  await expect(
    page.getByRole('heading', { name: 'Meus ingressos' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Nenhum ingresso' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explorar eventos' })).toBeVisible();
});
