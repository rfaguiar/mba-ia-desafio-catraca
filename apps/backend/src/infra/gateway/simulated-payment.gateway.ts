import type {
  PaymentDecision,
  PaymentGateway,
} from '../../domain/ticket/payment-gateway.gateway.js';

const SHORT_RANGE_MS = [2_000, 5_000] as const;
const LONG_RANGE_MS = [30_000, 40_000] as const;
const PERSISTENCE_HEADROOM_MS = 1_500;

type SimulatedPaymentGatewayOptions = {
  shortDelayMs?: number;
  longDelayMs?: number;
};

export class SimulatedPaymentGateway implements PaymentGateway {
  constructor(private readonly options: SimulatedPaymentGatewayOptions = {}) {}

  async process(
    cardSuffix: string,
    jobCreatedAt?: Date,
  ): Promise<PaymentDecision> {
    if (!/^\d{4}$/.test(cardSuffix)) {
      throw new Error('Payment gateway expects only the final four digits');
    }

    const outcome = outcomeFor(cardSuffix);
    const delayRangeMs = outcome.long ? LONG_RANGE_MS : SHORT_RANGE_MS;
    const overrideDelayMs =
      this.options[outcome.long ? 'longDelayMs' : 'shortDelayMs'];
    const delayMs = overrideDelayMs
      ?? randomDelay([
        delayRangeMs[0],
        delayRangeMs[1] - PERSISTENCE_HEADROOM_MS,
      ]);
    const waitMs = jobCreatedAt
      ? Math.max(0, jobCreatedAt.getTime() + delayMs - Date.now())
      : delayMs;

    await wait(waitMs);

    return {
      result: outcome.result,
      delayMs,
      delayRangeMs,
    };
  }
}

function outcomeFor(cardSuffix: string): {
  result: 'approved' | 'declined';
  long: boolean;
} {
  switch (cardSuffix) {
    case '0001':
      return { result: 'approved', long: false };
    case '0002':
      return { result: 'declined', long: false };
    case '0003':
      return { result: 'approved', long: true };
    case '0004':
      return { result: 'declined', long: true };
    default:
      return { result: 'declined', long: false };
  }
}

function randomDelay(range: readonly [number, number]): number {
  const [minimum, maximum] = range;
  return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
