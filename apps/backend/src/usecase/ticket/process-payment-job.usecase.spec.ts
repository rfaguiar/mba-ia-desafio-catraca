import { expect, test, vi } from 'vitest';
import type { FoundationJob } from '../../domain/foundation/job.repository.js';
import type { PaymentGateway } from '../../domain/ticket/payment-gateway.gateway.js';
import { ProcessPaymentJobUseCase } from './process-payment-job.usecase.js';

test('processes only the suffix and applies the gateway decision', async () => {
  const gateway: PaymentGateway = {
    process: vi.fn(async () => ({
      result: 'approved' as const,
      delayMs: 2_000,
      delayRangeMs: [2_000, 5_000] as const,
    })),
  };
  const decisions = {
    execute: vi.fn(async () => ({ applied: true })),
  };
  const useCase = new ProcessPaymentJobUseCase(gateway, decisions);

  await expect(useCase.execute({
    job: createJob({ payload: { cardSuffix: '0001' } }),
  })).resolves.toEqual({
    result: 'approved',
    applied: true,
  });
  expect(gateway.process).toHaveBeenCalledWith(
    '0001',
    new Date('2027-01-10T18:00:00.000Z'),
  );
  expect(decisions.execute).toHaveBeenCalledWith({
    ticketId: 'ticket-1',
    decision: 'approved',
    decidedAt: expect.any(Date),
  });
});

test.each([
  ['wrong kind', createJob({ kind: 'legacy' })],
  ['missing ticket', createJob({ ticketId: null })],
  ['missing suffix', createJob({ payload: {} })],
  [
    'complete card',
    createJob({
      payload: {
        cardSuffix: ['4000', '0000', '0000', '0001'].join(''),
      },
    }),
  ],
  [
    'extra sensitive payload',
    createJob({
      payload: {
        cardSuffix: '0001',
        cardNumber: ['4000', '0000', '0000', '0001'].join(''),
      },
    }),
  ],
])('rejects %s before calling the gateway', async (_, job) => {
  const gateway: PaymentGateway = {
    process: vi.fn(),
  };
  const decisions = {
    execute: vi.fn(),
  };
  const useCase = new ProcessPaymentJobUseCase(gateway, decisions);

  await expect(useCase.execute({ job })).rejects.toThrow();
  expect(gateway.process).not.toHaveBeenCalled();
  expect(decisions.execute).not.toHaveBeenCalled();
});

test('keeps the decision unapplied when the gateway fails', async () => {
  const gateway: PaymentGateway = {
    process: vi.fn(async () => {
      throw new Error('temporary gateway failure');
    }),
  };
  const decisions = {
    execute: vi.fn(),
  };
  const useCase = new ProcessPaymentJobUseCase(gateway, decisions);

  await expect(useCase.execute({
    job: createJob({ payload: { cardSuffix: '0001' } }),
  })).rejects.toThrow('temporary gateway failure');
  expect(decisions.execute).not.toHaveBeenCalled();
});

function createJob(
  overrides: Partial<FoundationJob> = {},
): FoundationJob {
  return {
    id: 'job-1',
    kind: 'process_payment',
    ticketId: 'ticket-1',
    payload: { cardSuffix: '0001' },
    status: 'processing',
    attempts: 1,
    availableAt: new Date('2027-01-10T18:00:00.000Z'),
    lockedAt: new Date('2027-01-10T18:00:00.000Z'),
    leaseExpiresAt: new Date('2027-01-10T18:05:00.000Z'),
    completedAt: null,
    lastError: null,
    createdAt: new Date('2027-01-10T18:00:00.000Z'),
    ...overrides,
  };
}
