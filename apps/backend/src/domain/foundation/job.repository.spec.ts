import { expect, test } from 'vitest';
import type { JobRepository } from './job.repository.js';

test('job repository port exposes claim and terminal transitions', async () => {
  const calls: string[] = [];
  const repository: JobRepository = {
    claimNext: async () => null,
    complete: async () => {
      calls.push('complete');
    },
    fail: async () => {
      calls.push('fail');
    },
  };

  await expect(repository.claimNext(new Date())).resolves.toBeNull();
  await repository.complete('job-id', 1, new Date());
  expect(calls).toEqual(['complete']);
});
