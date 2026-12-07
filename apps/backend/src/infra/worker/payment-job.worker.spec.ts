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
  };
}
