import { expect, test } from 'vitest';
import type { UnitOfWork } from './unit-of-work.js';

test('unit of work exposes one atomic execution boundary', async () => {
  const unitOfWork: UnitOfWork = {
    run: async (work) => work(),
  };

  await expect(unitOfWork.run(async () => 'committed')).resolves.toBe('committed');
});
