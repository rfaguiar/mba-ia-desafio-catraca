import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { PrismaClient } from '../../apps/backend/generated/client/client.js';
import { config } from '../../apps/backend/src/config/env.js';
import { Ticket } from '../../apps/backend/src/domain/ticket/ticket.entity.js';
import { SimulatedPaymentGateway } from '../../apps/backend/src/infra/gateway/simulated-payment.gateway.js';
import { JobPrismaRepository } from '../../apps/backend/src/infra/repository/foundation/job.prisma.repository.js';
import { TicketPrismaRepository } from '../../apps/backend/src/infra/repository/ticket/ticket.prisma.repository.js';
import { ApplyGatewayDecisionUseCase } from '../../apps/backend/src/usecase/ticket/apply-gateway-decision.usecase.js';
import { ProcessPaymentJobUseCase } from '../../apps/backend/src/usecase/ticket/process-payment-job.usecase.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
const eventId = '00000000-0000-4000-8000-000000001301';
const ticketIds = [
  '00000000-0000-4000-8000-000000000905',
  '00000000-0000-4000-8000-000000000906',
] as const;
const jobIds = [
  '00000000-0000-4000-8000-000000000915',
  '00000000-0000-4000-8000-000000000916',
] as const;
const claimTime = new Date('2099-01-01T00:00:00.000Z');

beforeAll(prepareEventAndJobs);

afterAll(async () => {
  await prisma.foundationJob.deleteMany({
    where: { id: { in: [...jobIds] } },
  });
  await prisma.ticket.deleteMany({ where: { id: { in: [...ticketIds] } } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.$disconnect();
});

test('claims, applies and completes a payment job with gateway evidence', async () => {
  const jobs = new JobPrismaRepository(prisma, 60_000, true);
  const tickets = new TicketPrismaRepository(prisma);
  const processor = new ProcessPaymentJobUseCase(
    new SimulatedPaymentGateway({ shortDelayMs: 1 }),
    new ApplyGatewayDecisionUseCase(tickets),
  );

  const job = await jobs.claimForPaymentTicket(claimTime, ticketIds[0]);
  if (!job) throw new Error('Expected the first payment job');
  expect(job.id).toBe(jobIds[0]);
  const result = await processor.execute({ job });
  await jobs.complete(job.id, job.attempts, claimTime, claimTime);

  expect(result).toEqual({ result: 'approved', applied: true });
  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: ticketIds[0] },
  })).resolves.toMatchObject({ status: 'confirmed' });
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[0] },
  })).resolves.toMatchObject({
    status: 'completed',
    gatewayCompletedAt: claimTime,
    lockedAt: null,
    leaseExpiresAt: null,
  });
});

test('unexpected gateway failure leaves the ticket pending and job retryable', async () => {
  const jobs = new JobPrismaRepository(prisma, 60_000, true);
  const tickets = new TicketPrismaRepository(prisma);
  const processor = new ProcessPaymentJobUseCase(
    {
      process: vi.fn(async () => {
        throw new Error('temporary gateway failure');
      }),
    },
    new ApplyGatewayDecisionUseCase(tickets),
  );
  const job = await jobs.claimForPaymentTicket(claimTime, ticketIds[1]);
  if (!job) throw new Error('Expected the retryable payment job');
  expect(job.id).toBe(jobIds[1]);

  await expect(processor.execute({ job })).rejects.toThrow(
    'temporary gateway failure',
  );
  const retryAt = new Date('2099-01-01T00:00:05.000Z');
  await jobs.fail(job.id, job.attempts, 'temporary failure', retryAt);

  await expect(prisma.ticket.findUniqueOrThrow({
    where: { id: ticketIds[1] },
  })).resolves.toMatchObject({ status: 'pending' });
  await expect(prisma.foundationJob.findUniqueOrThrow({
    where: { id: jobIds[1] },
  })).resolves.toMatchObject({
    status: 'pending',
    attempts: 1,
    availableAt: retryAt,
    lastError: 'temporary failure',
    lockedAt: null,
    leaseExpiresAt: null,
  });
});

async function prepareEventAndJobs(): Promise<void> {
  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: 'organizer-a@catraca.local' },
  });
  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: owner.id,
      name: 'Payment worker integration',
      startsAt: new Date(Date.now() + 86_400_000),
      location: 'Online',
      capacity: 2,
      occupiedSeats: 2,
      priceCents: 10000,
      status: 'published',
    },
  });
  const tickets = new TicketPrismaRepository(prisma);
  for (const [index, ticketId] of ticketIds.entries()) {
    await tickets.save(createTicket(ticketId, index));
    await prisma.foundationJob.create({
      data: {
        id: jobIds[index],
        kind: 'process_payment',
        ticketId,
        payload: { cardSuffix: index === 0 ? '0001' : '0002' },
        availableAt: claimTime,
      },
    });
  }
}

function createTicket(id: string, index: number): Ticket {
  return Ticket.restore({
    id,
    code: `PMT${id.slice(-7)}`,
    eventId,
    participantId: null,
    buyerEmail: `payment-${index}@example.com`,
    channel: 'partner',
    status: 'pending',
    checkedIn: false,
    checkedInAt: null,
    priceCents: 10000,
    createdAt: new Date('2027-01-10T18:00:00.000Z'),
    updatedAt: new Date('2027-01-10T18:00:00.000Z'),
  });
}
