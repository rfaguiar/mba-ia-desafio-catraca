import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { expect, test, type Page } from '@playwright/test';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const execFileAsync = promisify(execFile);
const eventId = '00000000-0000-4000-8000-000000001801';
const pendingTicketId = '00000000-0000-4000-8000-000000001812';
const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

test.beforeAll(async () => {
  await execFileAsync(
    'npm',
    [
      'run',
      'prisma:seed:f08-cancellation-fixtures',
      '--workspace',
      '@catraca/backend',
    ],
    {
      cwd: process.cwd(),
      env: process.env,
      shell: process.platform === 'win32',
    },
  );
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('late approval cannot reopen a cancelled pending ticket', async ({
  page,
}) => {
  test.setTimeout(55_000);
  const now = new Date();
  await prisma.foundationJob.updateMany({
    where: { ticketId: pendingTicketId },
    data: {
      status: 'pending',
      availableAt: now,
      lockedAt: null,
      leaseExpiresAt: null,
      completedAt: null,
      gatewayCompletedAt: null,
      attempts: 0,
      lastError: null,
    },
  });
  await expect.poll(async () => prisma.foundationJob.findFirstOrThrow({
    where: { ticketId: pendingTicketId },
    select: { status: true },
  }), { timeout: 10_000, interval: 100 }).toMatchObject({
    status: 'processing',
  });

  await login(page);
  await page.goto(`/organizer/events/${eventId}`);
  await page.getByRole('button', { name: 'Cancelar evento' }).click();
  const cancellationStartedAt = Date.now();
  await page
    .getByRole('button', { name: 'Confirmar cancelamento' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Evento cancelado' }),
  ).toBeVisible({ timeout: 10_000 });
  expect(Date.now() - cancellationStartedAt).toBeLessThanOrEqual(10_000);

  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: pendingTicketId },
    select: { status: true },
  })).resolves.toMatchObject({ status: 'cancelled' });

  await page.waitForTimeout(41_000);
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: pendingTicketId },
    select: { status: true },
  })).resolves.toMatchObject({ status: 'cancelled' });
  await expect(prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { status: true, occupiedSeats: true },
  })).resolves.toMatchObject({
    status: 'cancelled',
    occupiedSeats: 0,
  });
});

async function login(
  page: Page,
): Promise<void> {
  await page.goto('/login?next=/organizer');
  await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/organizer');
}
