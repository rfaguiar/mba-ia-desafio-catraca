import { expect, test, type Page } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for ticket purchase E2E');
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const createdEventIds = new Set<string>();
const createdParticipantEmails = new Set<string>();

test.use({ trace: 'off' });

test.afterEach(async ({ context }) => {
  const tokenHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => hashSessionToken(cookie.value));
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
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId: { in: [...createdEventIds] } } },
  });
  await prisma.ticket.deleteMany({
    where: { eventId: { in: [...createdEventIds] } },
  });
  await prisma.event.deleteMany({
    where: { id: { in: [...createdEventIds] } },
  });
  await prisma.$disconnect();
});

test('purchases a pending ticket and recovers its confirmed state on reload', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Compra pendente E2E',
  });
  await login(page);
  let releasePurchase!: () => void;
  const heldPurchase = new Promise<void>((resolve) => {
    releasePurchase = resolve;
  });
  await page.route(
    `**/api/events/${event.id}/purchases`,
    async (route) => {
      await heldPurchase;
      await route.continue();
    },
  );
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  const purchase = card.getByRole('button', { name: 'Comprar ingresso' });
  await purchase.click();
  await expect(
    card.getByRole('button', { name: 'Comprando...' }),
  ).toBeDisabled();
  releasePurchase();
  await expect(card.getByText('Pendente', { exact: true })).toBeVisible();
  await expect(card.getByLabel('Cartão')).toHaveCount(0);
  const persisted = await prisma.ticket.findFirstOrThrow({
    where: { eventId: event.id },
  });
  await expect(card).toContainText(persisted.code);
  await expect(card).toContainText('R$ 100,00');
  expect(await page.content()).not.toContain('4000000000000001');

  await expect
    .poll(
      async () =>
        (await prisma.ticket.findUniqueOrThrow({
          where: { id: persisted.id },
          select: { status: true },
        })).status,
      { timeout: 5_000 },
    )
    .toBe('confirmed');
  const recoveryRoute = '**/api/me/tickets';
  await page.route(recoveryRoute, async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'unavailable' }),
    });
  });
  await page.reload();
  const reloaded = eventCard(page, event.name);
  await expect(
    reloaded.getByRole('status').filter({ hasText: 'Ingressos esgotados' }),
  ).toBeVisible();
  await page.unroute(recoveryRoute);
  await page.reload();
  const recovered = eventCard(page, event.name);
  await expect(recovered.getByText('Confirmado', { exact: true })).toBeVisible();
  await expect(recovered).toContainText(persisted.code);
});

test('cleans an invalid card without partial confirmation', async ({ page }) => {
  const event = await createPublishedEvent({
    capacity: 2,
    name: 'Cartão inválido E2E',
  });
  await login(page);
  await page.goto('/');
  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('400000000000001');

  await card.getByRole('button', { name: 'Comprar ingresso' }).click();

  await expect(card.getByText('Cartão inválido', { exact: true })).toBeVisible();
  await expect(card.getByLabel('Cartão')).toHaveValue('');
  await expect(card.getByText('Pendente', { exact: true })).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(0);
  expect(await page.content()).not.toContain('400000000000001');
});

test('keeps purchase independent from optional reconciliation', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Compra sem reconciliação E2E',
  });
  await login(page);
  await page.route('**/api/me/tickets', async (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'internal_error' }),
    }),
  );
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();

  await expect(card.getByText('Pendente', { exact: true })).toBeVisible();
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);
});

test('redirects an expired session to safe authentication', async ({ page }) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Sessão expirada E2E',
  });
  await login(page);
  await page.goto('/');
  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  const sessionCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'catraca_session',
  );
  if (!sessionCookie) throw new Error('Authenticated session is missing');
  await prisma.session.deleteMany({
    where: {
      tokenHash: hashSessionToken(sessionCookie.value),
    },
  });

  await card.getByRole('button', { name: 'Comprar ingresso' }).click();

  await expect(page).toHaveURL(
    `/login?next=${encodeURIComponent(`/#event-${event.id}`)}`,
  );
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(0);
});

test('removes an event that becomes unavailable during purchase', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Evento indisponível E2E',
  });
  await login(page);
  await page.goto('/');
  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await prisma.event.update({
    where: { id: event.id },
    data: { status: 'draft' },
  });
  const purchaseResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith(`/api/events/${event.id}/purchases`),
  );

  await card.getByRole('button', { name: 'Comprar ingresso' }).click();
  expect((await purchaseResponse).status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: event.name }),
  ).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(0);
});

test('allows another purchase after a declined ticket is reloaded', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Nova tentativa após recusa E2E',
  });
  await login(page);
  await page.goto('/');
  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000002');
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();
  await expect(card.getByText('Pendente', { exact: true })).toBeVisible();

  await expect
    .poll(
      async () =>
        (await prisma.ticket.findFirst({
          where: { eventId: event.id },
          select: { status: true },
        }))?.status,
      { timeout: 5_000 },
    )
    .toBe('declined');
  const declined = await prisma.ticket.findFirstOrThrow({
    where: { eventId: event.id },
  });
  await page.reload();

  const reloaded = eventCard(page, event.name);
  await expect(reloaded.getByText('Recusado', { exact: true })).toBeVisible();
  await reloaded
    .getByRole('button', { name: 'Tentar outro cartão' })
    .click();
  await reloaded.getByLabel('Cartão').fill('4000000000000001');
  await reloaded.getByRole('button', { name: 'Comprar ingresso' }).click();

  await expect(reloaded.getByText('Pendente', { exact: true })).toBeVisible();
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(2);
  expect(declined.status).toBe('declined');
});

test('keeps owned recovery when accounts share the browser', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 3,
    name: 'Recuperação entre contas E2E',
  });
  await login(page);
  await page.goto('/');
  const participantCard = eventCard(page, event.name);
  await participantCard.getByLabel('Cartão').fill('4000000000000001');
  await participantCard
    .getByRole('button', { name: 'Comprar ingresso' })
    .click();
  await expect(
    participantCard.getByText('Pendente', { exact: true }),
  ).toBeVisible();
  const ownedTicket = await prisma.ticket.findFirstOrThrow({
    where: { eventId: event.id },
  });

  await page.getByRole('button', { name: 'Sair' }).click();
  const otherEmail = `other-${Date.now()}@catraca.local`;
  createdParticipantEmails.add(otherEmail);
  await page.goto('/register?next=/');
  await page.getByLabel('Nome').fill('Outro participante');
  await page.getByLabel('E-mail').fill(otherEmail);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/');
  const otherCard = eventCard(page, event.name);
  await expect(otherCard.getByLabel('Cartão')).toBeVisible();
  await expect(otherCard).not.toContainText(ownedTicket.code);

  await page.getByRole('button', { name: 'Sair' }).click();
  await login(page);
  const recoveredCard = eventCard(page, event.name);
  await expect(recoveredCard).toContainText(ownedTicket.code);
  await recoveredCard.getByLabel('Cartão').fill('400000000000001');
  await recoveredCard
    .getByRole('button', { name: 'Comprar ingresso' })
    .click();
  await expect(recoveredCard.getByText('Cartão inválido', { exact: true }))
    .toBeVisible();
  await expect(recoveredCard.getByLabel('Cartão')).toHaveValue('');
  await expect(recoveredCard).not.toContainText(ownedTicket.code);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);

  await recoveredCard.getByLabel('Cartão').fill('4000000000000001');
  const purchaseResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith(`/api/events/${event.id}/purchases`),
  );
  await recoveredCard
    .getByRole('button', { name: 'Comprar ingresso' })
    .click();
  const response = await purchaseResponse;
  expect(response.status()).toBe(202);
  const body = await response.json();
  expect(body).toMatchObject({ status: 'pending' });
  expect(JSON.stringify(body)).not.toContain('4000000000000001');
  await expect(
    recoveredCard.getByText('Pendente', { exact: true }),
  ).toBeVisible();
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(2);
  const participant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  const created = await prisma.ticket.findFirstOrThrow({
    where: {
      eventId: event.id,
      participantId: participant.id,
      id: { not: ownedTicket.id },
    },
  });
  expect(body).toMatchObject({
    ticketId: created.id,
    code: created.code,
  });
  expect(created.code).not.toBe(ownedTicket.code);
  await expect(recoveredCard).toContainText(created.code);
  await expect(recoveredCard).toContainText('R$ 100,00');
  await expect(recoveredCard.getByLabel('Cartão')).toHaveCount(0);
  expect(await page.content()).not.toContain('4000000000000001');

  await page.reload();
  const restoredAfterPurchase = eventCard(page, event.name);
  await expect(restoredAfterPurchase).toContainText(created.code);
  await expect(restoredAfterPurchase.getByLabel('Cartão')).toHaveValue('');
});

test('shows the exact sold-out message without a purchase action', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    occupiedSeats: 1,
    name: 'Ingresso esgotado E2E',
  });
  await login(page);
  const participant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  const restoredTicketId = randomUUID();
  await prisma.ticket.create({
    data: {
      id: restoredTicketId,
      eventId: event.id,
      participantId: participant.id,
      channel: 'web',
      buyerEmail: null,
      priceCents: 10_000,
      code: 'SOLDREST1',
      status: 'confirmed',
    },
  });
  await page.goto('/');
  const card = eventCard(page, event.name);

  const soldOut = card
    .getByRole('status')
    .filter({ hasText: 'Ingressos esgotados' });
  await expect(soldOut).toHaveText('Ingressos esgotados');
  await expect(card.getByRole('button', { name: 'Comprar ingresso' })).toHaveCount(0);
  await expect(card.getByText('Confirmado', { exact: true })).toBeVisible();
  await expect(
    card.getByRole('button', { name: 'Tentar outro cartão' }),
  ).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);
});

test('converges a purchase race to the sold-out state', async ({ page }) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Corrida de esgotamento E2E',
  });
  await login(page);
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await expect(card).toContainText('1 vaga disponível');
  const participant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  const existingTicketId = randomUUID();
  await prisma.$transaction([
    prisma.ticket.create({
      data: {
        id: existingTicketId,
        eventId: event.id,
        participantId: participant.id,
        channel: 'web',
        buyerEmail: null,
        priceCents: 10_000,
        code: 'SOLDOUT01',
        status: 'confirmed',
      },
    }),
    prisma.event.update({
      where: { id: event.id },
      data: { occupiedSeats: 1 },
    }),
  ]);
  const response = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'POST' &&
      candidate.url().endsWith(`/api/events/${event.id}/purchases`),
  );
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();
  const purchaseResponse = await response;
  expect(purchaseResponse.status()).toBe(409);
  await expect(purchaseResponse.json()).resolves.toEqual({ error: 'sold_out' });

  const soldOut = card
    .getByRole('status')
    .filter({ hasText: 'Ingressos esgotados' });
  await expect(soldOut).toHaveText('Ingressos esgotados');
  await expect(card.getByLabel('Cartão')).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Comprar ingresso' })).toHaveCount(0);
  await expect(card.getByText('Pendente', { exact: true })).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);
  await expect(
    prisma.ticket.findUnique({ where: { id: existingTicketId } }),
  ).resolves.not.toBeNull();
});

test('does not fabricate a ticket when the purchase response is lost', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Falha de confirmação E2E',
  });
  await login(page);
  await page.addInitScript(() => {
    Date.now = () => new Date('2030-01-01T00:00:00.000Z').getTime();
  });
  await page.route(
    `**/api/events/${event.id}/purchases`,
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
  );
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();

  await expect(
    card.getByText('Não foi possível confirmar o estado da compra', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    card.getByText('Consulte ou recarregue Meus ingressos.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    card.getByRole('link', { name: 'Abrir Meus ingressos' }),
  ).toBeVisible();
  await expect(card.getByText('Pendente', { exact: true })).toHaveCount(0);
  await expect(card.getByText('Confirmado', { exact: true })).toHaveCount(0);
  await expect(card.getByText('Recusado', { exact: true })).toHaveCount(0);
  await expect(card.getByLabel('Cartão')).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);

  await card
    .getByRole('button', { name: 'Consultar Meus ingressos' })
    .click();
  await expect(card).toContainText(
    'Há ingressos registrados em Meus ingressos. Confirme os detalhes antes de tentar novamente.',
  );
  await expect(card.getByText('Pendente', { exact: true })).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(1);
});

test('redirects when the session expires during recovery', async ({
  page,
}) => {
  const event = await createPublishedEvent({
    capacity: 1,
    name: 'Sessão de recuperação E2E',
  });
  await login(page);
  await page.route(
    `**/api/events/${event.id}/purchases`,
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
  );
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();
  await expect(
    card.getByRole('button', { name: 'Consultar Meus ingressos' }),
  ).toBeVisible();
  const sessionCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'catraca_session',
  );
  if (!sessionCookie) throw new Error('Authenticated session is missing');
  await prisma.session.deleteMany({
    where: { tokenHash: hashSessionToken(sessionCookie.value) },
  });

  await card
    .getByRole('button', { name: 'Consultar Meus ingressos' })
    .click();

  await expect(page).toHaveURL(
    `/login?next=${encodeURIComponent(`/#event-${event.id}`)}`,
  );
});

test('keeps concurrent purchase recovery unresolved', async ({ page }) => {
  const event = await createPublishedEvent({
    capacity: 2,
    name: 'Compra concorrente E2E',
  });
  await login(page);
  await page.route(
    `**/api/events/${event.id}/purchases`,
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
  );
  await page.goto('/');

  const card = eventCard(page, event.name);
  await card.getByLabel('Cartão').fill('4000000000000001');
  await card.getByRole('button', { name: 'Comprar ingresso' }).click();
  await expect(
    card.getByText('Não foi possível confirmar o estado da compra', {
      exact: true,
    }),
  ).toBeVisible();

  const participant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  await prisma.ticket.create({
    data: {
      id: randomUUID(),
      eventId: event.id,
      participantId: participant.id,
      channel: 'web',
      buyerEmail: null,
      priceCents: 10_000,
      code: `OTHER${Date.now().toString().slice(-5)}`,
      status: 'confirmed',
    },
  });

  await card
    .getByRole('button', { name: 'Consultar Meus ingressos' })
    .click();
  await expect(card).toContainText(
    'Há ingressos registrados em Meus ingressos. Confirme os detalhes antes de tentar novamente.',
  );
  await expect(card.getByText('Pendente', { exact: true })).toHaveCount(0);
  await expect(card.getByText('Confirmado', { exact: true })).toHaveCount(0);
  await expect(prisma.ticket.count({
    where: { eventId: event.id },
  })).resolves.toBe(2);
});

async function createPublishedEvent(input: {
  capacity: number;
  name: string;
  occupiedSeats?: number;
}): Promise<{ id: string; name: string }> {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  const id = randomUUID();
  await prisma.event.create({
    data: {
      id,
      ownerId: owner.id,
      name: input.name,
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Sala de compra F04',
      capacity: input.capacity,
      occupiedSeats: input.occupiedSeats ?? 0,
      priceCents: 10_000,
      status: 'published',
    },
  });
  createdEventIds.add(id);
  return { id, name: input.name };
}

async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('participant@catraca.local');
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL('/');
}

function eventCard(page: Page, name: string) {
  return page.getByRole('article').filter({
    has: page.getByRole('heading', { name }),
  });
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
