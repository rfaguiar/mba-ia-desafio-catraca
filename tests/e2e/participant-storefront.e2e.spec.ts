import { expect, test } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash } from 'node:crypto';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for participant storefront E2E');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const createdParticipantEmails = new Set<string>();

test.afterEach(async ({ context }) => {
  const tokenHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => createHash('sha256').update(cookie.value).digest('hex'));
  if (tokenHashes.length > 0) {
    await prisma.session.deleteMany({
      where: { tokenHash: { in: tokenHashes } },
    });
  }
  if (createdParticipantEmails.size > 0) {
    await prisma.user.deleteMany({
      where: { email: { in: [...createdParticipantEmails] } },
    });
    createdParticipantEmails.clear();
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('returns the visitor to the chosen event after authentication', async ({
  page,
}) => {
  const purchaseRequests: string[] = [];
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      request.url().includes('/purchases')
    ) {
      purchaseRequests.push(request.url());
    }
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Rascunho A' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Cancelado A' })).toHaveCount(0);
  const eventCard = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Publicado A' }),
  });
  const eventId = (await eventCard.getAttribute('id'))?.replace(/^event-/u, '');
  if (!eventId) throw new Error('Published event card has no stable id');

  await eventCard.getByRole('link', { name: 'Comprar ingresso' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/login');
  expect(new URL(page.url()).searchParams.get('next')).toBe(
    `/#event-${eventId}`,
  );
  await page.getByRole('link', { name: 'Criar conta' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/register');
  expect(new URL(page.url()).searchParams.get('next')).toBe(
    `/#event-${eventId}`,
  );

  const email = `visitor-${Date.now()}@catraca.local`;
  createdParticipantEmails.add(email);
  await page.getByLabel('Nome').fill('Visitante F05');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Criar conta' }).click();

  await expect(page).toHaveURL(`/#event-${eventId}`);
  await expect(
    page.getByRole('heading', { name: 'Publicado A' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Rascunho A' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Cancelado A' })).toHaveCount(0);
  expect(purchaseRequests).toEqual([]);
});
