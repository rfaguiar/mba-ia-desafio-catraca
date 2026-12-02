import { expect, test } from 'vitest';
import type { DatabaseHealthGateway } from './database-health.gateway.js';

test('database health port exposes the readiness result', async () => {
  const gateway: DatabaseHealthGateway = {
    check: async () => 'ok',
  };

  await expect(gateway.check()).resolves.toBe('ok');
});
