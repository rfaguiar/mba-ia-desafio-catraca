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
const participantId = '00000000-0000-4000-8000-000000002301';
const participantEmail = 'f05-my-tickets@catraca.local';
const eventId = '00000000-0000-4000-8000-000000002302';
const pendingTicketId = '00000000-0000-4000-8000-000000002303';
const confirmedTicketId = '00000000-0000-4000-8000-000000002304';

test.afterEach(async ({ context }) => {
  const tokenHashes = (await context.cookies())
    .filter((cookie) => cookie.name === 'catraca_session')
    .map((cookie) => createHash('sha256').update(cookie.value).digest('hex'));
  if (tokenHashes.length > 0) {
    await prisma.session.deleteMany({
      where: { tokenHash: { in: tokenHashes } },
    });
  }
  await cleanupParticipant();
  await cleanupEvent();
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('protects My tickets and renders the participant empty state', async ({
  page,
}) => {
  await createParticipant();

  await page.goto('/my-tickets');

  await expect(page).toHaveURL('/login?next=%2Fmy-tickets');
  await page.getByLabel('E-mail').fill(participantEmail);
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

test('renders all owned ticket details with canonical status labels', async ({
  page,
}) => {
  await createParticipant();
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Noite dos ingressos F05',
      startsAt: new Date('2027-01-20T21:00:00.000Z'),
      location: 'Rua das Artes, 100',
      capacity: 5,
      occupiedSeats: 2,
      priceCents: 15_000,
      status: 'published',
    },
  });
  await prisma.ticket.createMany({
    data: [
      {
        id: pendingTicketId,
        eventId,
        participantId,
        channel: 'web',
        code: 'F05PEND01',
        status: 'pending',
        priceCents: 10_000,
        createdAt: new Date('2027-01-11T18:00:00.000Z'),
      },
      {
        id: confirmedTicketId,
        eventId,
        participantId,
        channel: 'web',
        code: 'F05CONF01',
        status: 'confirmed',
        priceCents: 12_000,
        createdAt: new Date('2027-01-10T18:00:00.000Z'),
      },
    ],
  });

  await page.goto('/login?next=%2Fmy-tickets');
  await page.getByLabel('E-mail').fill(participantEmail);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL('/my-tickets');
  const cards = page.getByRole('list', { name: 'Ingressos do participante' })
    .getByRole('listitem');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Pendente');
  await expect(cards.first()).toContainText('R$ 100,00');
  await expect(
    cards.first().getByRole('textbox', { name: 'Código do ingresso' }),
  ).toHaveValue('F05PEND01');
  await expect(cards.nth(1)).toContainText('Confirmado');
  await expect(cards.nth(1)).toContainText('R$ 120,00');
  await expect(
    cards.nth(1).getByRole('textbox', { name: 'Código do ingresso' }),
  ).toHaveValue('F05CONF01');
  await expect(cards.nth(1)).toContainText('Noite dos ingressos F05');
  await expect(cards.nth(1)).toContainText('Rua das Artes, 100');

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const copyButton = cards.nth(1).getByRole('button', {
    name: 'Copiar código',
  });
  await copyButton.focus();
  await copyButton.press('Enter');
  await expect(
    cards.nth(1).getByRole('status', { name: 'Resultado da cópia' }),
  ).toHaveText('Código copiado');
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('F05CONF01');
  await expect(copyButton).toBeVisible();

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('clipboard denied');
        },
      },
    });
  });
  await copyButton.click();
  await expect(
    cards.nth(1).getByRole('status', { name: 'Resultado da cópia' }),
  ).toHaveText('Não foi possível copiar. Selecione o código manualmente.');
  const codeInput = cards.nth(1).getByRole('textbox', {
    name: 'Código do ingresso',
  });
  await expect(codeInput).toHaveValue('F05CONF01');
  await expect(codeInput).toBeFocused();
  await expect
    .poll(() => codeInput.evaluate((input: HTMLInputElement) =>
      [input.selectionStart, input.selectionEnd],
    ))
    .toEqual([0, 9]);
});

test('replaces pending with the latest persisted status after reload', async ({
  page,
}) => {
  await createParticipant();
  const [owner, foreignParticipant] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { email: 'organizer-a@catraca.local' },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'participant@catraca.local' },
    }),
  ]);
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Reload persistido F05',
      startsAt: new Date('2027-01-20T21:00:00.000Z'),
      location: 'Sala Reload',
      capacity: 2,
      occupiedSeats: 1,
      priceCents: 10_000,
      status: 'published',
    },
  });
  await prisma.ticket.create({
    data: {
      id: confirmedTicketId,
      eventId,
      participantId: foreignParticipant.id,
      channel: 'web',
      code: 'F05FORN01',
      status: 'confirmed',
      priceCents: 10_000,
      createdAt: new Date('2027-01-09T18:00:00.000Z'),
    },
  });

  await page.goto('/login?next=%2Fmy-tickets');
  await page.getByLabel('E-mail').fill(participantEmail);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL('/my-tickets');
  await expect(
    page.getByRole('heading', { name: 'Nenhum ingresso' }),
  ).toBeVisible();
  await expect(
    page.locator(`[data-ticket-id="${confirmedTicketId}"]`),
  ).toHaveCount(0);

  await page.goto('/');
  const eventCard = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Reload persistido F05' }),
  });
  await eventCard.getByLabel('Cartão').fill('4000000000000001');
  await eventCard.getByRole('button', { name: 'Comprar ingresso' }).click();
  await expect(eventCard.getByText('Pendente', { exact: true })).toBeVisible();
  const reloadNotBefore = Date.now() + 5_000;
  const pending = await prisma.ticket.findFirstOrThrow({
    where: { eventId, participantId },
  });
  const workerConfirmation = expect
    .poll(
      async () =>
        (
          await prisma.ticket.findUniqueOrThrow({
            where: { id: pending.id },
            select: { status: true },
          })
        ).status,
      { timeout: 5_000 },
    )
    .toBe('confirmed');

  await page.getByRole('link', { name: 'Meus ingressos' }).click();
  const card = page.locator(`[data-ticket-id="${pending.id}"]`);
  await expect(card).toContainText('Pendente');
  await expect(
    card.getByRole('textbox', { name: 'Código do ingresso' }),
  ).toHaveValue(pending.code);
  await expect(
    page.locator(`[data-ticket-id="${confirmedTicketId}"]`),
  ).toHaveCount(0);

  await page.getByRole('link', { name: 'Explorar eventos' }).click();
  const restored = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Reload persistido F05' }),
  });
  await expect(restored).toContainText(pending.code);
  await expect(restored.getByLabel('Cartão')).toHaveCount(0);
  await page.getByRole('link', { name: 'Meus ingressos' }).click();

  await workerConfirmation;
  await page.waitForTimeout(Math.max(0, reloadNotBefore - Date.now()));
  await page.reload();

  await expect(card).toContainText('Confirmado');
  await expect(card).not.toContainText('Pendente');
  await expect(card).toHaveAttribute('data-ticket-id', pending.id);
  await expect(
    card.getByRole('textbox', { name: 'Código do ingresso' }),
  ).toHaveValue(pending.code);
  await expect(
    page.locator(`[data-ticket-id="${confirmedTicketId}"]`),
  ).toHaveCount(0);
});

async function createParticipant(): Promise<void> {
  await cleanupParticipant();
  await prisma.event.deleteMany({ where: { id: eventId } });
  const seedParticipant = await prisma.user.findUniqueOrThrow({
    where: { email: 'participant@catraca.local' },
  });
  await prisma.user.create({
    data: {
      id: participantId,
      email: participantEmail,
      name: 'Participante F05',
      passwordHash: seedParticipant.passwordHash,
      role: 'participant',
    },
  });
}

async function cleanupParticipant(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { participantId } },
  });
  await prisma.ticket.deleteMany({ where: { participantId } });
  await prisma.session.deleteMany({ where: { userId: participantId } });
  await prisma.user.deleteMany({ where: { id: participantId } });
}

async function cleanupEvent(): Promise<void> {
  await prisma.foundationJob.deleteMany({
    where: { ticket: { eventId } },
  });
  await prisma.ticket.deleteMany({ where: { eventId } });
  await prisma.event.deleteMany({ where: { id: eventId } });
}
