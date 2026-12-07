import { expect, test, type Page } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash } from 'node:crypto';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required for event E2E');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

test.afterEach(async ({ context }) => {
  const tokenHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => hashSessionToken(cookie.value));
  if (tokenHashes.length > 0) {
    await prisma.session.deleteMany({ where: { tokenHash: { in: tokenHashes } } });
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe('F03 public event catalog', () => {
  test('shows only published events without owner data', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Eventos disponíveis' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado A' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado B' })).toBeVisible();
    await expect(page.getByText('Rascunho A')).toHaveCount(0);
    await expect(page.getByText('Cancelado A')).toHaveCount(0);

    const catalog = page.getByRole('region', { name: 'Catálogo público' });
    await expect(catalog).toContainText('Sala de Eventos A');
    await expect(catalog).toContainText('R$ 100,00');
    await expect(catalog).toContainText('7 vagas disponíveis');
    await expect(catalog.locator('time').first()).toContainText(/\d{2}\/\d{2}\/\d{4}/u);

    const html = await page.content();
    expect(html).not.toContain('organizer-a@catraca.local');
    expect(html).not.toContain('organizer-b@catraca.local');
    expect(html).not.toContain('ownerId');
    expect(html).not.toContain('occupiedSeats');
  });

  test('does not expose the authenticated event owner on the catalog', async ({
    page,
  }) => {
    await login(page, 'organizer-a@catraca.local');
    await page.goto('/');

    const html = await page.content();
    expect(html).not.toContain('Organizador A');
    expect(html).not.toContain('organizer-a@catraca.local');
    await expect(page.getByText('Autenticado', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publicado A' })).toBeVisible();
  });

  test('requeries the catalog after an organizer publishes an event', async ({
    context,
    page,
  }) => {
    const eventName = `Vitrine E2E ${Date.now()}`;
    let eventId: string | undefined;
    let sessionToken: string | undefined;
    let testError: unknown;

    try {
      await login(page, 'organizer-a@catraca.local');
      sessionToken = (await context.cookies()).find(
        (cookie) => cookie.name === 'catraca_session',
      )?.value;

      await page.goto('/organizer/events/new');
      await page.getByLabel('Nome').fill(eventName);
      await page.getByLabel('Início').fill(futureLocalDate());
      await page.getByLabel('Local').fill('Sala da Vitrine');
      await page.getByLabel('Lotação').fill('20');
      await page.getByLabel('Preço em reais').fill('125,00');
      await page.getByRole('button', { name: 'Criar evento' }).click();
      await expect(page).toHaveURL(
        /\/organizer\/events\/[0-9a-f-]{36}$/u,
      );
      eventId = new URL(page.url()).pathname.split('/').at(-1);
      await expect(page.getByText('Rascunho')).toBeVisible();

      await page.getByRole('button', { name: 'Publicar' }).click();
      await expect(page.getByText('Publicado')).toBeVisible();
      await context.clearCookies();
      await page.goto('/');

      const catalog = page.getByRole('region', { name: 'Catálogo público' });
      await expect(catalog.getByRole('heading', { name: eventName })).toBeVisible();
      await expect(catalog).toContainText('Sala da Vitrine');
      await expect(catalog).toContainText('R$ 125,00');
      await expect(catalog).toContainText('20 vagas disponíveis');
      await expect(catalog).not.toContainText('Rascunho A');
      await expect(catalog).not.toContainText('Cancelado A');

      await page.reload();
      await expect(
        page.getByRole('heading', { name: eventName }),
      ).toBeVisible();
      await expect(catalog).not.toContainText('Rascunho A');
      await expect(catalog).not.toContainText('Cancelado A');
    } catch (error) {
      testError = error;
    }

    const currentToken = (await context.cookies()).find(
      (cookie) => cookie.name === 'catraca_session',
    )?.value;
    const tokens = [sessionToken, currentToken].filter(
      (token): token is string => Boolean(token),
    );
    const cleanupResults = await Promise.allSettled([
      prisma.event.deleteMany({
        where: eventId ? { id: eventId } : { name: eventName },
      }),
      tokens.length > 0
        ? prisma.session.deleteMany({
            where: {
              tokenHash: {
                in: [...new Set(tokens)].map(hashSessionToken),
              },
            },
          })
        : Promise.resolve(),
    ]);
    const cleanupErrors = cleanupResults.flatMap((result) =>
      result.status === 'rejected' ? [result.reason] : [],
    );
    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        testError ? [testError, ...cleanupErrors] : cleanupErrors,
        'F03 catalog journey cleanup failed',
      );
    }
    if (testError) throw testError;
  });
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login?next=/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/');
}

function futureLocalDate(): string {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
