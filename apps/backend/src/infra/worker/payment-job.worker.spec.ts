import { expect, test, vi } from 'vitest';
import type {
  FoundationJob,
  JobRepository,
} from '../../domain/foundation/job.repository.js';
import { PaymentJobWorker } from './payment-job.worker.js';

test('processes an independent short job while a long job is blocked', async () => {
  const longStarted = deferred();
  const releaseLong = deferred();
  const completed = new Set<string>();
  const jobs = [createJob('long', '0003'), createJob('short', '0001')];
  const repository: JobRepository = {
    claimNext: vi.fn(async () => jobs.shift() ?? null),
    complete: vi.fn(async (id) => {
      completed.add(id);
    }),
    fail: vi.fn(),
  };
  const processor = {
    execute: vi.fn(async ({ job }: { job: FoundationJob }) => {
      if (job.payload['cardSuffix'] === '0003') {
        longStarted.resolve();
        await releaseLong.promise;
      }

      return {
        result: 'approved' as const,
        delayMs: 2_000,
        delayRangeMs: [2_000, 5_000] as const,
      };
    }),
  };
  const worker = new PaymentJobWorker(repository, processor, {
    concurrency: 2,
    pollIntervalMs: 1,
    retryDelayMs: 5,
    reportError: vi.fn(),
  });

  worker.start();
  await longStarted.promise;
  await vi.waitFor(() => {
    expect(completed.has('short')).toBe(true);
  });
  expect(completed.has('long')).toBe(false);

  releaseLong.resolve();
  await vi.waitFor(() => {
    expect(completed.has('long')).toBe(true);
  });
  await worker.stop();

  expect(
    vi.mocked(repository.claimNext).mock.calls.length,
  ).toBeGreaterThanOrEqual(
    2,
  );
});

test('requeues a gateway failure with a sanitized recoverable error', async () => {
  const job = createJob('retry', '0001');
  let claimed = false;
  const repository: JobRepository = {
    claimNext: vi.fn(async () => {
      if (claimed) return null;
      claimed = true;
      return job;
    }),
    complete: vi.fn(),
    fail: vi.fn(),
  };
  const processor = {
    execute: vi.fn(async () => {
      const completeCard = ['4000', '0000', '0000', '0001'].join('');
      throw new Error(`gateway failed for ${completeCard}`);
    }),
  };
  const worker = new PaymentJobWorker(repository, processor, {
    concurrency: 1,
    pollIntervalMs: 1,
    retryDelayMs: 5,
    reportError: vi.fn(),
  });

  worker.start();
  await vi.waitFor(() => {
    expect(repository.fail).toHaveBeenCalledOnce();
  });
  await worker.stop();

  expect(repository.complete).not.toHaveBeenCalled();
  const persistedError = vi.mocked(repository.fail).mock.calls[0]?.[2];
  expect(persistedError).toBe('gateway failed for [REDACTED_CARD]');
});

test('completes a late decision that has no ticket effect', async () => {
  const job = createJob('terminal', '0003');
  let claimed = false;
  const repository: JobRepository = {
    claimNext: vi.fn(async () => {
      if (claimed) return null;
      claimed = true;
      return job;
    }),
    complete: vi.fn(),
    fail: vi.fn(),
  };
  const processor = {
    execute: vi.fn(async () => ({
      result: 'approved' as const,
      applied: false,
    })),
  };
  const worker = new PaymentJobWorker(repository, processor, {
    concurrency: 1,
    pollIntervalMs: 1,
    retryDelayMs: 5,
    reportError: vi.fn(),
  });

  worker.start();
  await vi.waitFor(() => {
    expect(repository.complete).toHaveBeenCalledOnce();
  });
  await worker.stop();

  expect(repository.complete).toHaveBeenCalledWith(
    job.id,
    job.attempts,
    expect.any(Date),
    expect.any(Date),
  );
  expect(repository.fail).not.toHaveBeenCalled();
});

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
} {
  let resolve!: () => void;
  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function createJob(id: string, cardSuffix: string): FoundationJob {
  return {
    id,
    kind: 'process_payment',
    ticketId: `ticket-${id}`,
    payload: { cardSuffix },
    status: 'processing',
    attempts: 1,
    availableAt: new Date('2000-01-01T00:00:00.000Z'),
    lockedAt: new Date('2000-01-01T00:00:00.000Z'),
    leaseExpiresAt: new Date('2000-01-01T00:05:00.000Z'),
    completedAt: null,
    lastError: null,
    createdAt: new Date('2000-01-01T00:00:00.000Z'),
  };
}
