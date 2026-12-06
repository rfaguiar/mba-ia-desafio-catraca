import { expect, test, type Page } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash } from 'node:crypto';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required for event E2E');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const createdEventNames = new Set<string>();
const createdEventIds = new Set<string>();

test.afterEach(async ({ context }) => {
  const sessionHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => hashSessionToken(cookie.value));

  try {
    if (createdEventIds.size > 0) {
      await prisma.event.deleteMany({
        where: { id: { in: [...createdEventIds] } },
      });
    }
    if (createdEventNames.size > 0) {
      await prisma.event.deleteMany({
        where: {
          name: { in: [...createdEventNames] },
          id: { notIn: [...createdEventIds] },
        },
      });
    }
  } finally {
    createdEventIds.clear();
    createdEventNames.clear();
    if (sessionHashes.length > 0) {
      await prisma.session.deleteMany({
        where: { tokenHash: { in: sessionHashes } },
      });
    }
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe('F03 event management', () => {
  test('keeps a past-start event in the creation form without persistence', async ({
    page,
  }) => {
    await login(page, 'organizer-a@catraca.local');
    const eventName = `Evento passado E2E ${Date.now()}`;
    createdEventNames.add(eventName);

    await page.goto('/organizer/events/new');
    await page.getByLabel('Nome').fill(eventName);
    await page.getByLabel('Início').fill(pastLocalDate());
    await page.getByLabel('Local').fill('Sala sem persistência');
    await page.getByLabel('Lotação').fill('10');
    await page.getByLabel('Preço em reais').fill('100,00');
    await page.getByRole('button', { name: 'Criar evento' }).click();

    await expect(page).toHaveURL(/\/organizer\/events\/new$/u);
    await expect(
      page.getByText('Use uma data futura para o início do evento.'),
    ).toBeVisible();
    await expect(page.getByLabel('Nome')).toHaveValue(eventName);
    await expect(page.getByLabel('Local')).toHaveValue(
      'Sala sem persistência',
    );
    await expect(
      prisma.event.count({ where: { name: eventName } }),
    ).resolves.toBe(0);
  });

  test('creates, publishes and reloads a stable event URL', async ({
    context,
    page,
  }) => {
    await login(page, 'organizer-a@catraca.local');
    const sessionCookie = (await context.cookies()).find(
      (cookie) => cookie.name === 'catraca_session',
    );
    if (!sessionCookie) throw new Error('Organizer session cookie is missing');
    const sessionHash = createHash('sha256')
      .update(sessionCookie.value, 'utf8')
      .digest('hex');
    await expect(
      prisma.session.findUnique({ where: { tokenHash: sessionHash } }),
    ).resolves.not.toBeNull();

    await page.goto('/organizer/events/new');

    const eventName = `Workshop E2E ${Date.now()}`;
    createdEventNames.add(eventName);
    await page.getByLabel('Nome').fill(eventName);
    await page
      .getByLabel('Início')
      .fill(futureLocalDate());
    await page.getByLabel('Local').fill('Sala E2E');
    await page.getByLabel('Lotação').fill('10');
    await page.getByLabel('Preço em reais').fill('100,00');
    const creationNavigation = await holdManagementNavigation(page);
    await page.getByRole('button', { name: 'Criar evento' }).click();

    const creationEventId = await creationNavigation.started;
    createdEventIds.add(creationEventId);
    createdEventNames.delete(eventName);
    await expect(
      page.getByRole('button', { name: 'Criando…' }),
    ).toBeDisabled();
    creationNavigation.release();
    await expect(page).toHaveURL(
      /\/organizer\/events\/[0-9a-f-]{36}$/u,
    );
    await creationNavigation.dispose();
    await expect(page.getByText('Rascunho')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible();
    await expectNoSensitiveLeak(page, sessionCookie.value, sessionHash);
    const eventId = new URL(page.url()).pathname.split('/').at(-1);
    if (!eventId) throw new Error('Created event URL has no id');
    createdEventIds.add(eventId);
    createdEventNames.delete(eventName);
    const persisted = await prisma.event.findUnique({
      where: { id: eventId },
      include: { owner: { select: { email: true } } },
    });
    expect(persisted).toMatchObject({
      id: eventId,
      status: 'draft',
      owner: { email: 'organizer-a@catraca.local' },
    });

    await page.reload();
    await expect(page.getByText('Rascunho')).toBeVisible();
    await expectEventCounter(page, 'Início', 'UTC');
    await expectNoSensitiveLeak(page, sessionCookie.value, sessionHash);

    let publicationRequests = 0;
    await page.route(
      /\/api\/organizer\/events\/[^/]+\/publish$/u,
      async (route) => {
        publicationRequests += 1;
        await new Promise((resolve) => setTimeout(resolve, 300));
        await route.continue();
      },
    );
    const publishButton = page.getByRole('button', { name: 'Publicar' });
    await publishButton.click();
    await expect(
      page.getByRole('button', { name: 'Publicando…' }),
    ).toBeDisabled();
    await expectNoSensitiveLeak(page, sessionCookie.value, sessionHash);
    await expect(page.getByText('Publicado')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Publicar|Publicando/ }),
    ).toHaveCount(0);
    expect(publicationRequests).toBe(1);

    await page.reload();
    await expect(page.getByText('Publicado')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar' })).toHaveCount(0);
    await expectNoSensitiveLeak(page, sessionCookie.value, sessionHash);

    await prisma.event.update({
      where: { id: eventId },
      data: { occupiedSeats: 3 },
    });
    const persistedBeforeConflict = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
    });
    await page.reload();
    await page.getByRole('link', { name: 'Editar' }).click();
    await page.getByLabel('Nome').fill('Nome nao persistir');
    await page.getByLabel('Lotação').fill('2');
    await page
      .getByRole('button', { name: 'Salvar alterações' })
      .click();

    await expect(page.getByText('A capacidade mínima é 3')).toBeVisible();
    await expect(page.getByLabel('Nome')).toHaveValue('Nome nao persistir');
    await expect(
      prisma.event.findUnique({ where: { id: eventId } }),
    ).resolves.toEqual(persistedBeforeConflict);

    await page.getByLabel('Nome').fill(eventName);
    await page.getByLabel('Lotação').fill('12');
    const editNavigation = await holdManagementNavigation(
      page,
      eventId,
    );
    await page
      .getByRole('button', { name: 'Salvar alterações' })
      .click();
    await editNavigation.started;
    await expect(
      page.getByRole('button', { name: 'Salvando…' }),
    ).toBeDisabled();
    editNavigation.release();
    await expect(page).toHaveURL(
      new RegExp(`/organizer/events/${eventId}$`, 'u'),
    );
    await editNavigation.dispose();
    await expectEventCounter(page, 'Lotação', '12');
    await expectEventCounter(page, 'Vagas ocupadas', '3');

    await page.reload();
    await expectEventCounter(page, 'Lotação', '12');
    await expectEventCounter(page, 'Vagas ocupadas', '3');
  });
});

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login?next=/organizer/events/new');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/organizer/events/new');
}

async function expectNoSensitiveLeak(
  page: Page,
  sessionToken: string,
  sessionHash: string,
): Promise<void> {
  const html = await page.content();
  const storage = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }));
  for (const content of [html, storage.local, storage.session]) {
    expect(content).not.toContain('100,00');
    expect(content).not.toContain('10000');
    expect(content).not.toContain('127.0.0.1:4000');
    expect(content).not.toContain('http://backend:4000');
    expect(content).not.toContain(sessionToken);
    expect(content).not.toContain(sessionHash);
    expect(content).not.toContain('catraca_session=');
  }
}

function futureLocalDate(): string {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
}

function pastLocalDate(): string {
  return new Date(Date.now() - 86_400_000).toISOString().slice(0, 16);
}

async function expectEventCounter(
  page: Page,
  label: string,
  value: string,
): Promise<void> {
  await expect(
    page.locator('.event-management-summary div').filter({
      has: page.getByText(label, { exact: true }),
    }),
  ).toContainText(value);
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

async function holdManagementNavigation(
  page: Page,
  eventId?: string,
): Promise<{
  started: Promise<string>;
  release: () => void;
  dispose: () => Promise<void>;
}> {
  const idPattern = eventId ?? '[0-9a-f-]{36}';
  const pattern = new RegExp(
    `/organizer/events/${idPattern}(?:\\\\?.*)?$`,
    'u',
  );
  let resolveStarted!: (id: string) => void;
  let release!: () => void;
  let resolveFinished!: () => void;
  const started = new Promise<string>((resolve) => {
    resolveStarted = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const finished = new Promise<void>((resolve) => {
    resolveFinished = resolve;
  });

  await page.route(pattern, async (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split('/').at(-1);
    if (!id) throw new Error('Management navigation has no event id');
    resolveStarted(id);
    await gate;
    await route.continue();
    resolveFinished();
  });

  return {
    started,
    release,
    dispose: async () => {
      await finished;
      await page.unroute(pattern);
    },
  };
}
