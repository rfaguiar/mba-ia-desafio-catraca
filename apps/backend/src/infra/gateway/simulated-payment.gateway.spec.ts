import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PaymentGateway } from '../../domain/ticket/payment-gateway.gateway.js';
import { SimulatedPaymentGateway } from './simulated-payment.gateway.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('SimulatedPaymentGateway', () => {
  test.each([
    ['0001', 'approved', [2_000, 5_000], 'short'],
    ['0002', 'declined', [2_000, 5_000], 'short'],
    ['0003', 'approved', [30_000, 40_000], 'long'],
    ['0004', 'declined', [30_000, 40_000], 'long'],
    ['9999', 'declined', [2_000, 5_000], 'short'],
  ] as const)(
    'maps suffix %s to %s with its standard range',
    async (cardSuffix, result, delayRangeMs, delayKind) => {
      vi.useFakeTimers();
      const gateway: PaymentGateway = new SimulatedPaymentGateway({
        shortDelayMs: 2_000,
        longDelayMs: 30_000,
      });

      const processing = gateway.process(cardSuffix);
      await vi.advanceTimersByTimeAsync(
        delayKind === 'long' ? 30_000 : 2_000,
      );

      await expect(processing).resolves.toEqual({
        result,
        delayMs: delayKind === 'long' ? 30_000 : 2_000,
        delayRangeMs,
      });
    },
  );

  test('rejects the complete card instead of forwarding sensitive material', async () => {
    const gateway: PaymentGateway = new SimulatedPaymentGateway();
    const completeCard = ['4000', '0000', '0000', '0001'].join('');

    await expect(gateway.process(completeCard)).rejects.toThrow(
      'Payment gateway expects only the final four digits',
    );
  });
});
