import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { expect, test, type Page } from '@playwright/test';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';

const execFileAsync = promisify(execFile);
const eventId = '00000000-0000-4000-8000-000000001801';
const confirmedTicketId = '00000000-0000-4000-8000-000000001811';
const pendingTicketId = '00000000-0000-4000-8000-000000001812';
const lateDeclineJobId = '00000000-0000-4000-8000-000000002817';
const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is required');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

test.beforeEach(async () => {
  await seedCancellationFixtures();
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

for (const scenario of [
  {
    name: 'late approval cannot reopen a cancelled pending ticket',
    ticketId: pendingTicketId,
    suffix: '0003',
    terminalStatus: 'cancelled',
    prepareJob: async () => activateExistingJob(pendingTicketId),
  },
  {
    name: 'late decline cannot reopen a refunded confirmed ticket',
    ticketId: confirmedTicketId,
    suffix: '0004',
    terminalStatus: 'refunded',
    prepareJob: async () => createLateDeclineJob(),
  },
] as const) {
  test(scenario.name, async ({ page }) => {
    test.setTimeout(60_000);
    const job = await scenario.prepareJob();
    await expect.poll(
      async () => prisma.foundationJob.findUniqueOrThrow({
        where: { id: job.id },
        select: { status: true, attempts: true },
      }),
      { timeout: 10_000, interval: 100 },
    ).toMatchObject({ status: 'processing', attempts: 1 });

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

    const durableEvent = await prisma.eventCancellationEvent.findUniqueOrThrow({
      where: { eventId },
      select: {
        id: true,
        refundedCount: true,
        cancelledCount: true,
      },
    });
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: scenario.ticketId },
      select: { status: true },
    })).resolves.toMatchObject({ status: scenario.terminalStatus });

    await expect.poll(
      async () => prisma.foundationJob.findUniqueOrThrow({
        where: { id: job.id },
        select: {
          status: true,
          gatewayCompletedAt: true,
          completedAt: true,
        },
      }),
      { timeout: 45_000, interval: 250 },
    ).toMatchObject({
      status: 'completed',
      gatewayCompletedAt: expect.any(Date),
      completedAt: expect.any(Date),
    });

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Evento cancelado' }),
    ).toBeVisible();
    await expect(prisma.ticket.findUniqueOrThrow({
      where: { id: scenario.ticketId },
      select: { status: true },
    })).resolves.toMatchObject({ status: scenario.terminalStatus });
    await expect(prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { status: true, occupiedSeats: true },
    })).resolves.toMatchObject({
      status: 'cancelled',
      occupiedSeats: 0,
    });
    await expect(prisma.eventCancellationEvent.findUniqueOrThrow({
      where: { eventId },
      select: {
        id: true,
        refundedCount: true,
        cancelledCount: true,
      },
    })).resolves.toEqual(durableEvent);
  });
}

async function seedCancellationFixtures(): Promise<void> {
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
}

async function activateExistingJob(ticketId: string) {
  const now = new Date();
  return prisma.foundationJob.updateManyAndReturn({
    where: { ticketId },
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
    select: { id: true },
  }).then(([job]) => {
    if (!job) throw new Error('F08 payment job was not activated');
    return job;
  });
}

async function createLateDeclineJob() {
  return prisma.foundationJob.create({
    data: {
      id: lateDeclineJobId,
      kind: 'process_payment',
      payload: { cardSuffix: '0004' },
      ticketId: confirmedTicketId,
      status: 'pending',
      attempts: 0,
      availableAt: new Date(),
      createdAt: new Date(),
    },
    select: { id: true },
  });
}

async function login(page: Page): Promise<void> {
  await page.goto('/login?next=/organizer');
  await page.getByLabel('E-mail').fill('organizer-a@catraca.local');
  await page.getByLabel('Senha').fill('Catraca123!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/organizer');
}
