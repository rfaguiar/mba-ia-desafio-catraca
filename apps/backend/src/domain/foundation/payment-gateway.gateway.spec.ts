import { expect, test } from 'vitest';
import type { PaymentGateway } from './payment-gateway.gateway.js';

test('payment gateway port accepts only the card suffix as sensitive input', async () => {
  const gateway: PaymentGateway = {
    process: async (cardSuffix) => ({
      result: cardSuffix === '0001' ? 'approved' : 'declined',
      delayMs: 10,
      delayRangeMs: [2000, 5000],
    }),
  };

  await expect(gateway.process('0001')).resolves.toMatchObject({ result: 'approved' });
});
