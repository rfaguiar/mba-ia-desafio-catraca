import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PaymentGateway } from '../../domain/ticket/payment-gateway.gateway.js';
import { SimulatedPaymentGateway } from './simulated-payment.gateway.js';

type GatewayCase = {
  cardSuffix: string;
  result: 'approved' | 'declined';
  delayRangeMs: [number, number];
};

const gatewayCases = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../tests/fixtures/f04/gateway-cases.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as GatewayCase[];

afterEach(() => {
  vi.useRealTimers();
});

describe('SimulatedPaymentGateway', () => {
  test.each(gatewayCases)(
    'maps suffix $cardSuffix to $result with its standard range',
    async ({ cardSuffix, result, delayRangeMs }) => {
      vi.useFakeTimers();
      const gateway: PaymentGateway = new SimulatedPaymentGateway({
        shortDelayMs: 2_000,
        longDelayMs: 30_000,
      });

      const processing = gateway.process(cardSuffix);
      const delayMs = delayRangeMs[0];
      await vi.advanceTimersByTimeAsync(delayMs);

      await expect(processing).resolves.toEqual({
        result,
        delayMs,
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
