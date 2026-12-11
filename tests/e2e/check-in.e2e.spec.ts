import { expect, test, type Page } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash } from 'node:crypto';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import {
  f07EventFixtures,
  f07TicketFixtures,
} from '../../apps/backend/prisma/f07-fixtures.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required for F07 E2E');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const operational = f07EventFixtures[0];
const other = f07EventFixtures[1];
const cancelled = f07EventFixtures[2];
const unused = f07TicketFixtures[0];
const used = f07TicketFixtures[1];
const pending = f07TicketFixtures[2];
const otherTicket = f07TicketFixtures.find(
  ({ handle }) => handle === 'ticket-other-event',
);
if (!otherTicket) throw new Error('F07 other-event ticket is missing');
const issuedSessionHashes = new Set<string>();

test.describe.configure({ mode: 'serial', timeout: 60_000 });

test.beforeEach(async () => {
  await prisma.event.update({
    where: { id: operational.id },
    data: { status: 'published' },
  });
  await prisma.ticket.update({
    where: { id: unused.id },
    data: { checkedIn: false, checkedInAt: null },
  });
});

test.afterEach(async ({ context }) => {
  const currentHashes = (await context.cookies())
    .filter(({ name }) => name === 'catraca_session')
    .map(({ value }) =>
      createHash('sha256').update(value, 'utf8').digest('hex'));
  for (const hash of currentHashes) issuedSessionHashes.add(hash);
  if (issuedSessionHashes.size > 0) {
    await prisma.session.deleteMany({
      where: { tokenHash: { in: [...issuedSessionHashes] } },
    });
    issuedSessionHashes.clear();
  }
});

test.afterAll(async () => {
  await prisma.ticket.update({
    where: { id: unused.id },
    data: { checkedIn: false, checkedInAt: null },
  });
  await prisma.event.update({
    where: { id: operational.id },
    data: { status: 'published' },
  });
  await prisma.$disconnect();
});

test('shows exact priorities and updates the operational panel once', async ({
  page,
}) => {
  await login(page, 'organizer-a@catraca.local', operational.id);
  await expectCounter(page, 'Confirmados', '2');
  await expectCounter(page, 'Pendentes', '1');
  await expectCounter(page, 'Check-ins', '1');
  await expectCounter(page, 'Vagas disponíveis', '7');
  await expectCounter(page, 'Receita (centavos)', '22000');
  await expectCounter(page, 'Estornados', '1');

  await submitCode(page, otherTicket.code);
  await expect(page.getByRole('status')).toHaveText(
    'Ingresso inválido para este evento',
  );
  await expectCounter(page, 'Check-ins', '1');
  await expect(
    prisma.ticket.findUniqueOrThrow({ where: { id: otherTicket.id } }),
  ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });

  await submitCode(page, pending.code);
  await expect(page.getByRole('status')).toHaveText(
    'Ingresso não confirmado',
  );
  await expectCounter(page, 'Check-ins', '1');
  await expect(
    prisma.ticket.findUniqueOrThrow({ where: { id: pending.id } }),
  ).resolves.toMatchObject({ checkedIn: false, checkedInAt: null });

  const usedBefore = await prisma.ticket.findUniqueOrThrow({
    where: { id: used.id },
  });
  await submitCode(page, used.code);
  await expect(page.getByRole('status')).toHaveText('Ingresso já utilizado');
  await expectCounter(page, 'Check-ins', '1');
  await expect(
    prisma.ticket.findUniqueOrThrow({ where: { id: used.id } }),
  ).resolves.toMatchObject({
    checkedIn: true,
    checkedInAt: usedBefore.checkedInAt,
  });

  await submitCode(page, unused.code);
  await expect(page.getByRole('status')).toHaveText('Entrada liberada');
  await expectCounter(page, 'Check-ins', '2');
  await expectCounter(page, 'Confirmados', '2');
  await expectCounter(page, 'Receita (centavos)', '22000');
  await expectCounter(page, 'Vagas disponíveis', '7');

  await page.reload();
  await expectCounter(page, 'Check-ins', '2');
  await expectCounter(page, 'Confirmados', '2');
});

test('replaces cancelled operation and denies cross-role access', async ({
  page,
}) => {
  await login(page, 'organizer-a@catraca.local', cancelled.id);
  await expect(page.getByText('Evento cancelado', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Código do ingresso')).toHaveCount(0);
  await expectCounter(page, 'Vagas disponíveis', '0');

  await page.context().clearCookies();
  await login(page, 'organizer-a@catraca.local', other.id);
  await expect(
    page.getByRole('heading', { name: 'Recurso indisponível' }),
  ).toBeVisible();
  await expect(page.getByText('Painel operacional')).toHaveCount(0);

  await page.context().clearCookies();
  await login(page, 'participant@catraca.local', operational.id);
  await expect(page.getByText('Acesso negado')).toBeVisible();
  await expect(page.getByText('Painel operacional')).toHaveCount(0);
  await expect(page.getByLabel('Código do ingresso')).toHaveCount(0);
});

test('admits exactly one simultaneous BFF check-in', async ({ page }) => {
  await login(page, 'organizer-a@catraca.local', operational.id);
  const responses = await page.evaluate(
    async ({ eventId, code }) => {
      const request = () =>
        fetch(`/api/organizer/events/${eventId}/check-ins`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code }),
        }).then(async (response) => ({
          status: response.status,
          body: await response.json(),
        }));
      return Promise.all([request(), request()]);
    },
    { eventId: operational.id, code: unused.code },
  );

  expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(
    responses.find(({ status }) => status === 200)?.body.message,
  ).toBe('Entrada liberada');
  expect(
    responses.find(({ status }) => status === 409)?.body.message,
  ).toBe('Ingresso já utilizado');
  const persisted = await prisma.ticket.findUniqueOrThrow({
    where: { id: unused.id },
  });
  expect(persisted.checkedIn).toBe(true);
  expect(persisted.checkedInAt).toBeInstanceOf(Date);
  await page.reload();
  await expectCounter(page, 'Check-ins', '2');
});

async function login(
  page: Page,
  email: string,
  eventId: string,
): Promise<void> {
  const path = `/organizer/events/${eventId}`;
  await page.goto(`/login?next=${encodeURIComponent(path)}`);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(path);
  for (const cookie of await page.context().cookies()) {
    if (cookie.name !== 'catraca_session') continue;
    issuedSessionHashes.add(
      createHash('sha256').update(cookie.value, 'utf8').digest('hex'),
    );
  }
}

async function submitCode(page: Page, code: string): Promise<void> {
  await page.getByLabel('Código do ingresso').fill(code);
  await page
    .getByRole('button', { name: 'Realizar check-in' })
    .click();
}

async function expectCounter(
  page: Page,
  label: string,
  value: string,
): Promise<void> {
  await expect(
    page.locator('.operational-counters div').filter({
      has: page.getByText(label, { exact: true }),
    }).locator('dd'),
  ).toHaveText(value);
}
